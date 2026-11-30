const User = require('../modules/users/users.model');
const Event = require('../modules/events/events.model');
const MentorSession = require('../modules/mentorship/mentorship.model');
const ForumPost = require('../modules/forum/forum.model');
const FraudLog = require('../models/FraudLog');
const JobPosting = require('../modules/jobs/jobs.model');
const StudyGroup = require('../modules/study-groups/studyGroups.model');
const Message = require('../modules/chat/chat.model');
const VerificationRequest = require('../modules/verification/verification.model');
const { FULL_USER_SELECT } = require('../modules/users/users.fields');

exports.getDashboardStats = async (req, res) => {
  try {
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

    res.json({
      stats: { totalUsers, students, alumni, events, sessions, pendingFraud: fraudLogs, forumPosts, jobs, studyGroups, pendingVerifications },
      recentUsers,
      monthlySignups,
      last30Days,
      sessionStatus,
      topMentoringSkills,
      mentoringAlumni,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getAllUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 20, flagged } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (flagged === 'true') filter.isFlagged = true;
    if (search) filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];

    const users = await User.find(filter)
      .select(FULL_USER_SELECT)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(Number(limit));
    const total = await User.countDocuments(filter);

    res.json({ users, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { isActive, isFlagged, role } = req.body;

    // Demo accounts can't be deactivated or have their role changed, even by admins
    const target = await User.findById(req.params.id).select('isDemo role');
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.isDemo && (isActive === false || (role && role !== target.role))) {
      return res.status(403).json({ error: "Demo accounts can't be deactivated or have their role changed" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        ...(isActive !== undefined && { isActive }),
        ...(isFlagged !== undefined && { isFlagged }),
        ...(role && { role })
      },
      { new: true }
    ).select(FULL_USER_SELECT);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getFraudLogs = async (req, res) => {
  try {
    const logs = await FraudLog.find({ resolved: false })
      .populate('user', 'name email avatar')
      .sort({ createdAt: -1 }).limit(50);
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.resolveFraudLog = async (req, res) => {
  try {
    const log = await FraudLog.findByIdAndUpdate(
      req.params.id,
      { resolved: true, resolvedBy: req.user._id },
      { new: true }
    );
    if (!log) return res.status(404).json({ error: 'Log not found' });

    // When resolving, optionally clear the user's flag
    if (log.user) {
      await User.findByIdAndUpdate(log.user, { isFlagged: false, fraudScore: 0 });
    }

    res.json({ log });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
