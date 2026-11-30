const User = require('../models/User');
const JobPosting = require('../modules/jobs/jobs.model');
const Event = require('../models/Event');
const ForumPost = require('../models/ForumPost');
const { PUBLIC_USER_SELECT } = require('../utils/userFields');

const MIN_QUERY = 2;
const MAX_QUERY = 100;
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;

// Treat the query as plain text: ".*" must match the characters ".*", not everything
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/search?q=python[&limit=5]
// Up to `limit` (default 5, max 20) matches of each type. Reads only, and only data the
// caller could already see: public user fields, active jobs, published events, forum posts.
exports.search = async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, MAX_QUERY) : '';
    if (q.length < MIN_QUERY) {
      return res.status(400).json({ error: `Search needs at least ${MIN_QUERY} characters` });
    }
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    const re = new RegExp(escapeRegex(q), 'i');

    const [users, jobs, events, posts] = await Promise.all([
      User.find({
        isActive: true,
        verificationStatus: { $ne: 'pending' }, // accounts awaiting admin review stay out of search
        $or: [{ name: re }, { skills: re }, { currentCompany: re }, { currentRole: re }, { department: re }],
      }).select(PUBLIC_USER_SELECT).sort({ name: 1 }).limit(limit),

      JobPosting.find({ isActive: true, $or: [{ title: re }, { company: re }, { skills: re }] })
        .select('title company location type skills salary deadline')
        .sort({ createdAt: -1 }).limit(limit),

      Event.find({ isPublished: true, $or: [{ title: re }, { tags: re }] })
        .select('title type scheduledAt tags status')
        .sort({ scheduledAt: -1 }).limit(limit),

      ForumPost.find({ $or: [{ title: re }, { tags: re }] })
        .select('title category tags author createdAt upvotes')
        .populate('author', 'name avatar')
        .sort({ createdAt: -1 }).limit(limit),
    ]);

    res.json({ q, users, jobs, events, posts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
