const { body } = require('express-validator');
const validate = require('../../middleware/validate');

const stringOrStrings = (value) =>
  typeof value === 'string' || (Array.isArray(value) && value.every((v) => typeof v === 'string'));

// POST /study-groups
const createGroupRules = [
  body('name').trim().notEmpty().withMessage('Group name is required').bail().isLength({ max: 100 }).withMessage('Group name is too long (100 characters at most)'),
  body('subject').trim().notEmpty().withMessage('Subject is required').bail().isLength({ max: 150 }).withMessage('Subject is too long (150 characters at most)'),
  body('description').optional().isString().withMessage('Description must be text').bail().isLength({ max: 2000 }).withMessage('Description is too long (2000 characters at most)'),
  body('maxMembers').optional({ checkFalsy: true }).isInt({ min: 2, max: 100 }).withMessage('Max members must be a whole number between 2 and 100'),
  body('tags').optional().custom(stringOrStrings).withMessage('Tags must be text or a list of text'),
  body('isPublic').optional().isBoolean().withMessage('isPublic must be true or false'),
];

// POST /study-groups/:id/messages
const messageRules = [
  body('content').isString().withMessage('Message is required').bail().trim().notEmpty().withMessage('Message is required')
    .bail().isLength({ max: 2000 }).withMessage('Message is too long (2000 characters at most)'),
];

// /study-groups/:id. An id that cannot be a group id is a plain "not found".
const groupIdParam = validate.idParam('Group not found');

module.exports = { createGroupRules, messageRules, groupIdParam };
