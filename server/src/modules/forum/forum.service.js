/**
 * Forum: all database logic and rules (threads, replies, upvotes, who may delete).
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const ForumPost = require('./forum.model');
const ApiError = require('../../utils/ApiError');
const escapeRegex = require('../../utils/escapeRegex');
const { parsePagination, pageInfo } = require('../../utils/paginate');
const { createNotification } = require('../notifications/notifications.service');
const { awardAchievement } = require('../achievements/achievements.service');

async function createPost(user, { title, content, category, tags }, io) {
  let post;
  try {
    post = await ForumPost.create({ title: title.trim(), content: content.trim(), category, tags, author: user._id });
  } catch (err) {
    if (err.name === 'ValidationError') throw ApiError.badRequest(err.message);
    throw err;
  }
  await post.populate('author', 'name avatar role currentRole');
  awardAchievement(user._id, 'first_post', io).catch(() => {});
  return post;
}

async function listPosts(query) {
  const { category, search } = query;
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (category) filter.category = category;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i'); // plain text, not a pattern
    filter.$or = [{ title: re }, { content: re }, { tags: re }];
  }
  // The list does not carry the replies themselves, only how many there are (replyCount)
  const [rows, total] = await Promise.all([
    ForumPost.aggregate([
      { $match: filter },
      { $sort: { isPinned: -1, createdAt: -1, _id: -1 } },
      { $skip: skip },
      { $limit: limit },
      { $addFields: { replyCount: { $size: { $ifNull: ['$replies', []] } } } },
      { $project: { replies: 0 } },
    ]),
    ForumPost.countDocuments(filter),
  ]);
  const posts = await ForumPost.populate(rows, { path: 'author', select: 'name avatar role currentRole' });
  return { posts, ...pageInfo({ total, page, limit }) };
}

// A thread with paginated replies. Reading it counts as a view.
async function getPost(id, { replyPage = 1, replyLimit = 20 }) {
  const pageNum = Math.max(1, parseInt(replyPage, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(replyLimit, 10) || 20));

  const post = await ForumPost.findByIdAndUpdate(id, { $inc: { views: 1 } }, { new: true })
    .populate('author', 'name avatar role currentRole currentCompany');
  if (!post) throw ApiError.notFound('Post not found');

  // Paginate replies (newest last, sliced)
  const totalReplies = post.replies.length;
  const start = (pageNum - 1) * limitNum;
  const paginatedReplies = post.replies.slice(start, start + limitNum);

  // Populate reply authors inline
  const populated = await ForumPost.populate(paginatedReplies, { path: 'author', select: 'name avatar role currentRole' });

  return {
    post: { ...post.toObject(), replies: populated },
    replyMeta: { total: totalReplies, page: pageNum, pages: Math.max(1, Math.ceil(totalReplies / limitNum)) },
  };
}

async function addReply(user, id, content, io) {
  const post = await ForumPost.findById(id);
  if (!post) throw ApiError.notFound('Post not found');
  if (post.isClosed) throw ApiError.badRequest('Post is closed');
  if (!content?.trim()) throw ApiError.badRequest('Reply content is required');

  post.replies.push({ author: user._id, content: content.trim() });
  await post.save();
  const newReply = post.replies[post.replies.length - 1];
  await ForumPost.populate(newReply, { path: 'author', select: 'name avatar role currentRole' });

  // Notify post author (not if replying to own post)
  if (!post.author.equals(user._id)) {
    await createNotification({
      recipient: post.author,
      sender: user._id,
      type: 'forum_reply',
      title: `${user.name} replied to your post`,
      message: `"${post.title.substring(0, 60)}"`,
      link: `/forum/${post._id}`,
      io
    }).catch(() => {});
  }

  return { reply: newReply, totalReplies: post.replies.length };
}

// Upvote, or remove the upvote if already given (atomic update)
async function toggleUpvote(user, id, io) {
  const post = await ForumPost.findById(id).select('author title upvotes');
  if (!post) throw ApiError.notFound('Post not found');
  const already = post.upvotes.some((u) => u.equals(user._id));
  const updated = await ForumPost.findByIdAndUpdate(
    id,
    already ? { $pull: { upvotes: user._id } } : { $addToSet: { upvotes: user._id } },
    { new: true }
  ).select('upvotes');

  // Notify author on upvote (not own upvote, only when upvoting not un-upvoting)
  if (!already && !post.author.equals(user._id)) {
    await createNotification({
      recipient: post.author,
      sender: user._id,
      type: 'post_upvoted',
      title: `${user.name} upvoted your post`,
      message: `"${post.title.substring(0, 60)}"`,
      link: `/forum/${post._id}`,
      io
    }).catch(() => {});

    // Check helpful_member achievement (10 total upvotes across all posts)
    const result = await ForumPost.aggregate([
      { $match: { author: post.author } },
      { $project: { count: { $size: '$upvotes' } } },
      { $group: { _id: null, total: { $sum: '$count' } } }
    ]);
    if (result[0]?.total >= 10) {
      awardAchievement(post.author, 'helpful_member', io).catch(() => {});
    }
  }

  return { upvotes: updated.upvotes.length, upvoted: !already };
}

async function deletePost(user, id) {
  const post = await ForumPost.findById(id);
  if (!post) throw ApiError.notFound('Post not found');
  if (!post.author.equals(user._id) && user.role !== 'admin') throw ApiError.forbidden('Not authorized');
  await post.deleteOne();
}

module.exports = { createPost, listPosts, getPost, addReply, toggleUpvote, deletePost };
