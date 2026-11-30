const { body } = require('express-validator');
const validate = require('../../middleware/validate');
const ForumPost = require('./forum.model');

// Allowed values come from the model so the two never drift apart
const CATEGORIES = ForumPost.schema.path('category').enumValues;

const stringOrStrings = (value) =>
  typeof value === 'string' || (Array.isArray(value) && value.every((v) => typeof v === 'string'));

// POST /forum
const createPostRules = [
  body('title').trim().notEmpty().withMessage('Title is required').bail().isLength({ max: 200 }).withMessage('Title is too long (200 characters at most)'),
  body('content').trim().notEmpty().withMessage('Content is required').bail().isLength({ max: 10000 }).withMessage('Content is too long (10000 characters at most)'),
  body('category').optional({ checkFalsy: true }).isIn(CATEGORIES).withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),
  body('tags').optional().custom(stringOrStrings).withMessage('Tags must be text or a list of text'),
];

// POST /forum/:id/replies
const replyRules = [
  body('content').trim().notEmpty().withMessage('Reply content is required').bail().isLength({ max: 5000 }).withMessage('Reply is too long (5000 characters at most)'),
];

// /forum/:id. An id that cannot be a post id is a plain "not found".
const postIdParam = validate.idParam('Post not found');

module.exports = { createPostRules, replyRules, postIdParam };
