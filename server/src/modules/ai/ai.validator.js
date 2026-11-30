const { body, query } = require('express-validator');
const validate = require('../../middleware/validate');

// Rules run before any model call, so a bad request never costs an API request.

// POST /ai/chat: history may only contain what the chat window can send (user and assistant turns)
const chatRules = [
  body('message').isString().withMessage('Message is required').bail().trim().notEmpty().withMessage('Message is required')
    .bail().isLength({ max: 2000 }).withMessage('Message is too long (2000 characters at most)'),
  body('history').optional().isArray({ max: 50 }).withMessage('History must be a list of at most 50 messages'),
  body('history.*.role').isIn(['user', 'assistant']).withMessage('Each history message needs a role of user or assistant'),
  body('history.*.content').isString().withMessage('Each history message needs text content').bail()
    .isLength({ max: 5000 }).withMessage('A history message is too long (5000 characters at most)'),
];

// GET /ai/skill-gap?targetRole=...
const skillGapRules = [
  query('targetRole').isString().trim().notEmpty().withMessage('targetRole is required')
    .bail().isLength({ max: 100 }).withMessage('targetRole is too long (100 characters at most)'),
];

// GET /ai/interview-questions?role=...&level=...
const interviewRules = [
  query('role').isString().trim().notEmpty().withMessage('role required')
    .bail().isLength({ max: 100 }).withMessage('role is too long (100 characters at most)'),
  query('level').optional().isString().trim().isLength({ max: 50 }).withMessage('level is too long (50 characters at most)'),
];

// /ai/forum/:postId/suggest. An id that cannot be a post id is a plain "not found".
const postIdParam = validate.idParam('Post not found', 'postId');

module.exports = { chatRules, skillGapRules, interviewRules, postIdParam };
