const User = require('../models/User');
const Event = require('../models/Event');
const MentorSession = require('../models/MentorSession');
const ForumPost = require('../models/ForumPost');
const FraudLog = require('../models/FraudLog');
const JobPosting = require('../models/JobPosting');
const StudyGroup = require('../models/StudyGroup');
const { FULL_USER_SELECT } = require('../utils/userFields');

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

    res.json({
      stats: { totalUsers, students, alumni, events, sessions, pendingFraud: fraudLogs, forumPosts, jobs, studyGroups },
      recentUsers,
      monthlySignups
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
