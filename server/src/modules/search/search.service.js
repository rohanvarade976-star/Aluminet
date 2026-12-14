/**
 * Search: people, jobs, events and discussions in one call. Reads only, and only data the caller
 * could already see: public user fields, active jobs, published events, forum posts.
 */
const User = require('../users/users.model');
const { PUBLIC_USER_SELECT } = require('../users/users.fields');
const JobPosting = require('../jobs/jobs.model');
const Event = require('../events/events.model');
const ForumPost = require('../forum/forum.model');
const escapeRegex = require('../../utils/escapeRegex');

const MAX_QUERY = 100;
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;

// Up to `limit` (default 5, max 20) matches of each type. The query is treated as plain text.
async function search(rawQuery, rawLimit) {
  const q = String(rawQuery).trim().slice(0, MAX_QUERY);
  const limit = Math.min(Math.max(parseInt(rawLimit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const re = new RegExp(escapeRegex(q), 'i');

  const [users, jobs, events, posts] = await Promise.all([
    User.find({
      isActive: true,
      verificationStatus: { $nin: ['pending', 'rejected'] }, // hide pending and rejected accounts from search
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

  return { q, users, jobs, events, posts };
}

module.exports = { search };
