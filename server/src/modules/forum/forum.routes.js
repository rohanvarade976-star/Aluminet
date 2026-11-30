const router = require('express').Router();
const { protect } = require('../../middleware/auth.middleware');
const { fraudDetect } = require('../../middleware/fraud.middleware');
const validate = require('../../middleware/validate');
const { createPostRules, replyRules, postIdParam } = require('./forum.validator');
const forum = require('./forum.controller');

router.get('/', protect, forum.getPosts);
router.post('/', protect, fraudDetect, createPostRules, validate, forum.createPost);
router.get('/:id', protect, postIdParam, validate, forum.getPost);
router.post('/:id/replies', protect, fraudDetect, postIdParam, replyRules, validate, forum.addReply);
router.post('/:id/upvote', protect, fraudDetect, postIdParam, validate, forum.upvotePost);
router.delete('/:id', protect, fraudDetect, postIdParam, validate, forum.deletePost);

module.exports = router;
