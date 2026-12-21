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

  const parsedDate = scheduledAt ? new Date(scheduledAt) : null;

  let session;
  try {
    session = await MentorSession.create({
      mentor: mentorId, mentee: user._id,
      title, description, scheduledAt: parsedDate, duration: duration || 60
    });
  } catch (err) {
    if (err.name === 'ValidationError') throw ApiError.badRequest(err.message);
    throw err;
  }

  const timeLabel = parsedDate ? parsedDate.toLocaleString() : 'To be decided mutually in chat';
  sendEmail({
    to: mentor.email,
    recipient: mentor,
    subject: `New mentorship session request from ${user.name}`,
    html: `<h3>Session Request</h3><p><strong>${user.name}</strong> requested a session: <em>${title}</em></p><p>Preferred time: ${timeLabel}</p>`
  }).catch(() => {});

  // In-app notification to mentor
  await createNotification({
    recipient: mentorId,
    sender: user._id,
    type: 'session_request',
    title: `New session request from ${user.name}`,
    message: parsedDate ? `Topic: ${title}` : `Topic: ${title} (Time TBD)`,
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
      .sort({ createdAt: -1 })
      .skip(skip).limit(limit),
    MentorSession.countDocuments(mine),
  ]);
  return { sessions, ...pageInfo({ total, page, limit }) };
}

// Update a session. Who may change what:
//   mentor: status pending->confirmed, confirmed->completed; scheduledAt, duration, meetLink, notes
//   mentor or mentee: cancel a pending request, or a confirmed session that hasn't started yet
//   mentee: rating (1-5, once, only after completed), feedback
// Anything else is rejected with 403; a rating before completion is a 400.
async function updateSession(user, id, { status, scheduledAt, duration, meetLink, notes, rating, feedback }, io) {
  const session = await MentorSession.findById(id);
  if (!session) throw ApiError.notFound('Session not found');

  const isMentor = session.mentor.equals(user._id);
  const isMentee = session.mentee.equals(user._id);
  if (!isMentor && !isMentee) throw ApiError.forbidden('Not authorized');

  // Fields owned by one side
  if (!isMentor && (meetLink !== undefined || notes !== undefined || scheduledAt !== undefined || duration !== undefined)) {
    throw ApiError.forbidden('Only the mentor can schedule, add a meeting link, or add notes');
  }
  if (!isMentee && (rating !== undefined || feedback !== undefined)) {
    throw ApiError.forbidden('Only the mentee can rate a session or leave feedback');
  }

  // Completed and cancelled sessions cannot be rescheduled or have their link changed
  if (status === undefined && (scheduledAt !== undefined || duration !== undefined || meetLink !== undefined)
      && (session.status === 'completed' || session.status === 'cancelled')) {
    throw ApiError.badRequest('Cannot reschedule or update the meeting link for a completed or cancelled session');
  }

  // Validate new scheduledAt if provided
  let nextDate = null;
  if (scheduledAt !== undefined && scheduledAt !== '' && scheduledAt !== null) {
    nextDate = new Date(scheduledAt);
    if (Number.isNaN(nextDate.getTime())) {
      throw ApiError.badRequest('Date and time must be a valid date');
    }
    if (nextDate <= new Date()) {
      throw ApiError.badRequest('Scheduled time must be in the future');
    }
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
    if (status === 'confirmed' && !nextDate && !session.scheduledAt) {
      throw ApiError.badRequest('Please set a date and time before confirming the session');
    }
    if (cancel && from === 'confirmed' && session.scheduledAt && new Date(session.scheduledAt) <= new Date()) {
      throw ApiError.badRequest('Cannot cancel a session that has already started');
    }
    if (status === 'completed' && session.scheduledAt && new Date(session.scheduledAt) > new Date()) {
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

  const wasConfirmed = session.status === 'confirmed';
  let timeChanged = false;
  let linkChanged = false;

  if (status !== undefined) session.status = status;
  if (nextDate) {
    if (!session.scheduledAt || session.scheduledAt.getTime() !== nextDate.getTime()) timeChanged = true;
    session.scheduledAt = nextDate;
  }
  if (duration !== undefined && duration !== '' && duration !== null) {
    session.duration = Number(duration);
  }
  if (meetLink !== undefined) {
    const cleaned = typeof meetLink === 'string' ? meetLink.trim() : '';
    if (cleaned !== (session.meetLink || '')) linkChanged = true;
    session.meetLink = cleaned;
  }
  if (notes !== undefined) session.notes = notes;
  if (rating !== undefined) session.rating = rating;
  if (feedback !== undefined) session.feedback = feedback;
  await session.save();

  if (status === 'confirmed') {
    const when = session.scheduledAt ? session.scheduledAt.toLocaleString() : 'TBD';
    await createNotification({
      recipient: session.mentee,
      sender: user._id,
      type: 'session_confirmed',
      title: `Session confirmed by ${user.name}`,
      message: `"${session.title}" is scheduled for ${when}${session.meetLink ? ' · Meeting link ready' : ''}`,
      link: '/sessions',
      io
    }).catch(() => {});

    User.findById(session.mentee).select('email name isDemo').then((mentee) => {
      if (!mentee?.email) return;
      return sendEmail({
        to: mentee.email,
        recipient: mentee,
        subject: `Session confirmed: ${session.title}`,
        html: `<h3>Session Confirmed</h3><p><strong>${user.name}</strong> confirmed your session: <em>${session.title}</em></p><p>Scheduled: ${when}</p>${session.meetLink ? `<p>Meeting Link: <a href="${session.meetLink}">${session.meetLink}</a></p>` : ''}`
      });
    }).catch(() => {});
  } else if (wasConfirmed && (timeChanged || linkChanged)) {
    const when = session.scheduledAt ? session.scheduledAt.toLocaleString() : 'TBD';
    await createNotification({
      recipient: session.mentee,
      sender: user._id,
      type: 'session_confirmed',
      title: `Session updated by ${user.name}`,
      message: `"${session.title}" updated · ${when}${session.meetLink ? ' · Link attached' : ''}`,
      link: '/sessions',
      io
    }).catch(() => {});
  } else if (status === 'cancelled') {
    const recipient = isMentor ? session.mentee : session.mentor;
    await createNotification({
      recipient,
      sender: user._id,
      type: 'session_confirmed',
      title: `Session cancelled by ${user.name}`,
      message: `"${session.title}" was cancelled`,
      link: '/sessions',
      io
    }).catch(() => {});
  } else if (status === 'completed') {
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

  return session.populate([
    { path: 'mentor', select: 'name avatar currentRole currentCompany' },
    { path: 'mentee', select: 'name avatar department' },
  ]);
}

module.exports = { getMatches, listMentors, bookSession, listMySessions, updateSession };
