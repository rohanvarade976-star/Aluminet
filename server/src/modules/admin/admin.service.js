/**
 * Admin: dashboard numbers, user management and fraud logs. Admin-only routes (see admin.routes.js).
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const FraudLog = require('./admin.model');
const User = require('../users/users.model');
const { FULL_USER_SELECT } = require('../users/users.fields');
const Event = require('../events/events.model');
const MentorSession = require('../mentorship/mentorship.model');
const ForumPost = require('../forum/forum.model');
const JobPosting = require('../jobs/jobs.model');
const StudyGroup = require('../study-groups/studyGroups.model');
const Message = require('../chat/chat.model');
const VerificationRequest = require('../verification/verification.model');
const ApiError = require('../../utils/ApiError');
const escapeRegex = require('../../utils/escapeRegex');
const { parsePagination, pageInfo } = require('../../utils/paginate');

async function getDashboardStats() {
  const [
    totalUsers, students, alumni, events, sessions,
    fraudLogs, forumPosts, jobs, studyGroups, recentUsers
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'alumni' }),
    Event.countDocuments(),
    MentorSession.countDocuments(),
    FraudLog.countDocuments({ resolved: false }),
    ForumPost.countDocuments(),
    JobPosting.countDocuments({ isActive: true }),
    StudyGroup.countDocuments({ isActive: true }),
    User.find().sort({ createdAt: -1 }).limit(5)
      .select('name email role avatar createdAt isVerified')
  ]);

  // Monthly signups for chart (last 6 months)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const monthlySignups = await User.aggregate([
    { $match: { createdAt: { $gte: sixMonthsAgo } } },
    { $group: { _id: { month: { $month: '$createdAt' }, year: { $year: '$createdAt' } }, count: { $sum: 1 } } },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);

  // Last 30 days (Asia/Kolkata days, today included): one entry per day, zero days included.
  // India has no daylight saving, so every day is exactly 24h.
  const DAYS = 30;
  const TZ = 'Asia/Kolkata';
  const dayKey = (d) => d.toLocaleDateString('en-CA', { timeZone: TZ }); // YYYY-MM-DD
  const start = new Date(new Date(`${dayKey(new Date())}T00:00:00+05:30`).getTime() - (DAYS - 1) * 86400000);

  const dailyCounts = async (Model, extraMatch = {}) => {
    const rows = await Model.aggregate([
      { $match: { createdAt: { $gte: start }, ...extraMatch } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((r) => [r._id, r.count]));
  };
  const [newUsersByDay, sessionsByDay, messagesByDay] = await Promise.all([
    dailyCounts(User), dailyCounts(MentorSession), dailyCounts(Message, { isDeleted: { $ne: true } }),
  ]);
  const last30Days = Array.from({ length: DAYS }, (_, i) => {
    const date = dayKey(new Date(start.getTime() + i * 86400000));
    return { date, newUsers: newUsersByDay.get(date) || 0, sessions: sessionsByDay.get(date) || 0, messages: messagesByDay.get(date) || 0 };
  });

  // Session status breakdown over all sessions, so the parts add up to stats.sessions
  const statusRows = await MentorSession.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  const sessionStatus = { pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
  statusRows.forEach((r) => { sessionStatus[r._id] = r.count; });

  // Top 5 skills among alumni who are mentoring (a confirmed or completed session).
  // share = % of those mentoring alumni who list the skill.
  const mentoring = await MentorSession.aggregate([
    { $match: { status: { $in: ['confirmed', 'completed'] } } },
    { $group: { _id: '$mentor', sessions: { $sum: 1 } } },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'mentor' } },
    { $unwind: '$mentor' },
    { $match: { 'mentor.role': 'alumni' } },
    { $facet: {
      total: [{ $count: 'n' }],
      skills: [
        { $unwind: '$mentor.skills' },
        { $group: { _id: { $toLower: { $trim: { input: '$mentor.skills' } } }, name: { $first: '$mentor.skills' }, mentors: { $sum: 1 }, sessions: { $sum: '$sessions' } } },
        { $sort: { mentors: -1, sessions: -1, _id: 1 } },
        { $limit: 5 },
      ],
    } },
  ]);
  const mentoringAlumni = mentoring[0]?.total[0]?.n || 0;
  const topMentoringSkills = (mentoring[0]?.skills || []).map((s) => ({
    skill: s.name, mentors: s.mentors, sessions: s.sessions,
    share: mentoringAlumni ? Math.round((s.mentors / mentoringAlumni) * 1000) / 10 : 0,
  }));

  const pendingVerifications = await VerificationRequest.countDocuments({ status: 'pending' });

  return {
    stats: { totalUsers, students, alumni, events, sessions, pendingFraud: fraudLogs, forumPosts, jobs, studyGroups, pendingVerifications },
    recentUsers,
    monthlySignups,
    last30Days,
    sessionStatus,
    topMentoringSkills,
    mentoringAlumni,
  };
}

async function listUsers(query) {
  const { role, search, flagged } = query;
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (role) filter.role = role;
  if (flagged === 'true') filter.isFlagged = true;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i'); // plain text, not a pattern
    filter.$or = [{ name: re }, { email: re }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select(FULL_USER_SELECT)
      .sort({ createdAt: -1 })
      .skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return { users, ...pageInfo({ total, page, limit }) };
}

async function updateUser(admin, id, { isActive, isFlagged, role }) {
  if (admin && admin._id.equals(id) && (isActive === false || (role && role !== 'admin'))) {
    throw ApiError.badRequest('You cannot deactivate or demote your own admin account');
  }
  // Demo accounts can't be deactivated or have their role changed, even by admins
  const target = await User.findById(id).select('isDemo role');
  if (!target) throw ApiError.notFound('User not found');
  if (target.isDemo && (isActive === false || (role && role !== target.role))) {
    throw ApiError.forbidden("Demo accounts can't be deactivated or have their role changed");
  }

  const user = await User.findByIdAndUpdate(
    id,
    {
      ...(isActive !== undefined && { isActive }),
      ...(isFlagged !== undefined && { isFlagged }),
      ...(role && { role })
    },
    { new: true }
  ).select(FULL_USER_SELECT);
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

async function listFraudLogs() {
  const logs = await FraudLog.find({ resolved: false })
    .populate('user', 'name email avatar')
    .sort({ createdAt: -1 }).limit(50);
  return { logs };
}

// Marks a log resolved and clears the user's flag and score
async function resolveFraudLog(admin, id) {
  const log = await FraudLog.findByIdAndUpdate(id, { resolved: true, resolvedBy: admin._id }, { new: true });
  if (!log) throw ApiError.notFound('Log not found');

  if (log.user) await User.findByIdAndUpdate(log.user, { isFlagged: false, fraudScore: 0 });
  return log;
}

module.exports = { getDashboardStats, listUsers, updateUser, listFraudLogs, resolveFraudLog };
