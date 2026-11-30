// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const forumService = require('./forum.service');

exports.createPost = asyncHandler(async (req, res) => {
  const post = await forumService.createPost(req.user, req.body, req.io);
  res.status(201).json({ post });
});

exports.getPosts = asyncHandler(async (req, res) => {
  res.json(await forumService.listPosts(req.query));
});

exports.getPost = asyncHandler(async (req, res) => {
  res.json(await forumService.getPost(req.params.id, req.query));
});

exports.addReply = asyncHandler(async (req, res) => {
  const result = await forumService.addReply(req.user, req.params.id, req.body.content, req.io);
  res.status(201).json(result);
});

exports.upvotePost = asyncHandler(async (req, res) => {
  res.json(await forumService.toggleUpvote(req.user, req.params.id, req.io));
});

exports.deletePost = asyncHandler(async (req, res) => {
  await forumService.deletePost(req.user, req.params.id);
  res.json({ message: 'Post deleted' });
});
