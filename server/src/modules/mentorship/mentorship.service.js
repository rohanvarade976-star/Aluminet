/**
 * Mentorship: AI matches, the mentor list, and the session life cycle
 * (book -> confirm -> complete -> rate, or cancel), with the rules for who may do what.
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const MentorSession = require('./mentorship.model');
const { findMatchesForStudent } = require('./matching.engine');
const User = require('../users/users.model');
const ApiError = require('../../utils/ApiError');
const escapeRegex = require('../../utils/escapeRegex');
const { parsePagination, pageInfo } = require('../../utils/paginate');
const { awardAchievement } = require('../achievements/achievements.service');
const { createNotification } = require('../notifications/notifications.service');
const { sendEmail } = require('../../services/emailService');

const SESSION_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

// Mentors that match the student's skills and interests at 70% or more
async function getMatches(user) {
  return { matches: await findMatchesForStudent(user) }; // req.user already has the skills and interests
}

async function listMentors(query) {
  const { skills, department } = query;
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';
  const { page, limit, skip } = parsePagination(query);
  // Only verified alumni can be mentors
  const filter = { role: 'alumni', verificationStatus: 'approved', isActive: true, isFlagged: false };
  if (skills) filter.skills = { $in: skills.split(',') };
  if (department) filter.department = department;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i'); // plain text, not a pattern
    filter.$or = [{ name: re }, { currentCompany: re }, { currentRole: re }, { skills: re }];
  }

  const [mentors, total] = await Promise.all([
    User.find(filter)
      .select('name avatar department currentCompany currentRole skills bio location graduationYear')
      .sort({ _id: 1 }) // a stable order, so pages never overlap
      .skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return { mentors, ...pageInfo({ total, page, limit }) };
}

async function bookSession(user, { mentorId, title, description, scheduledAt, duration }, io) {
  const mentor = await User.findById(mentorId);
  // Only verified alumni can be booked as mentors
  if (!mentor || mentor.role !== 'alumni' || mentor.verificationStatus !== 'approved') {
    throw ApiError.notFound('Mentor not found');
  }

  let session;
  try {
    session = await MentorSession.create({
      mentor: mentorId, mentee: user._id,
      title, description, scheduledAt, duration: duration || 60
    });
  } catch (err) {
    if (err.name === 'ValidationError') throw ApiError.badRequest(err.message);
    throw err;
  }

  await sendEmail({
    to: mentor.email,
    recipient: mentor,
    subject: `New mentorship session request from ${user.name}`,
    html: `<h3>Session Request</h3><p><strong>${user.name}</strong> wants to book a session: <em>${title}</em></p><p>Scheduled: ${new Date(scheduledAt).toLocaleString()}</p>`
  });

  // In-app notification to mentor
  await createNotification({
    recipient: mentorId,
    sender: user._id,
    type: 'session_request',
    title: `New session request from ${user.name}`,
    message: `Topic: ${title}`,
    link: '/sessions',
    io
  }).catch(() => {});

  // Award first_session achievement to student
  awardAchievement(user._id, 'first_session', io).catch(() => {});

  return session.populate(['mentor', 'mentee'], 'name avatar');
}

// Sessions where the user is the mentor (alumni) or the mentee (students)
async function listMySessions(user, query) {
  const { page, limit, skip } = parsePagination(query);
  const mine = user.role === 'alumni' ? { mentor: user._id } : { mentee: user._id };
  const [sessions, total] = await Promise.all([
    MentorSession.find(mine)
      .populate('mentor', 'name avatar currentRole currentCompany')
      .populate('mentee', 'name avatar department')
      .sort({ scheduledAt: -1 })
      .skip(skip).limit(limit),
    MentorSession.countDocuments(mine),
  ]);
  return { sessions, ...pageInfo({ total, page, limit }) };
}

// Update a session. Who may change what:
//   mentor: status pending->confirmed, confirmed->completed; meetLink, notes
//   mentor or mentee: cancel a pending request, or a confirmed session that hasn't started yet
//   mentee: rating (1-5, once, only after completed), feedback
// Anything else is rejected with 403; a rating before completion is a 400.
async function updateSession(user, id, { status, meetLink, notes, rating, feedback }, io) {
  const session = await MentorSession.findById(id);
  if (!session) throw ApiError.notFound('Session not found');

  const isMentor = session.mentor.equals(user._id);
  const isMentee = session.mentee.equals(user._id);
  if (!isMentor && !isMentee) throw ApiError.forbidden('Not authorized');

  // Fields owned by one side
  if (!isMentor && (meetLink !== undefined || notes !== undefined)) {
    throw ApiError.forbidden('Only the mentor can add a meeting link or notes');
  }
  if (!isMentee && (rating !== undefined || feedback !== undefined)) {
    throw ApiError.forbidden('Only the mentee can rate a session or leave feedback');
  }

  // Status changes
  if (status !== undefined) {
    if (!SESSION_STATUSES.includes(status)) throw ApiError.badRequest('Invalid status');
    const from = session.status;
    // Either side may cancel: a pending request, or a confirmed session that hasn't started yet
    const cancel = status === 'cancelled' && (from === 'pending' || from === 'confirmed');
    const allowed = cancel || (isMentor
      && ((status === 'confirmed' && from === 'pending') || (status === 'completed' && from === 'confirmed')));
    if (!allowed) throw ApiError.forbidden(`You cannot change this session from ${from} to ${status}`);
    if (cancel && from === 'confirmed' && new Date(session.scheduledAt) <= new Date()) {
      throw ApiError.badRequest('Cannot cancel a session that has already started');
    }
    if (status === 'completed' && new Date(session.scheduledAt) > new Date()) {
      throw ApiError.badRequest('Cannot mark as complete before the scheduled time');
    }
  }

  // Rating and feedback (mentee only, after the session is completed)
  if (rating !== undefined || feedback !== undefined) {
    if (session.status !== 'completed') {
      throw ApiError.badRequest('You can only rate a session after it is completed');
    }
    if (rating !== undefined) {
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw ApiError.badRequest('Rating must be a whole number from 1 to 5');
      }
      if (session.rating) throw ApiError.badRequest('This session has already been rated');
    }
    if (feedback !== undefined && (typeof feedback !== 'string' || feedback.length > 1000)) {
      throw ApiError.badRequest('Feedback must be text of at most 1000 characters');
    }
  }

  if (status !== undefined) session.status = status;
  if (meetLink) session.meetLink = meetLink;
  if (notes) session.notes = notes;
  if (rating !== undefined) session.rating = rating;
  if (feedback) session.feedback = feedback;
  await session.save();

  if (status === 'completed') {
    const completedCount = await MentorSession.countDocuments({ mentee: session.mentee, status: 'completed' });
    if (completedCount >= 5) awardAchievement(session.mentee, 'five_sessions', io).catch(() => {});
    // Notify mentee that session was marked complete
    await createNotification({
      recipient: session.mentee,
      sender: user._id,
      type: 'session_confirmed',
      title: 'Session marked as completed',
      message: `Your session "${session.title}" has been completed`,
      link: '/sessions',
      io
    }).catch(() => {});
  }

  return session;
}

module.exports = { getMatches, listMentors, bookSession, listMySessions, updateSession };
