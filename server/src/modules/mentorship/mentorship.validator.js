const { body } = require('express-validator');
const validate = require('../../middleware/validate');

const isDate = (value) => !Number.isNaN(new Date(value).getTime());
const isHttpUrl = (value) => /^https?:\/\/.+/i.test(String(value).trim());

// POST /mentors/sessions
const bookSessionRules = [
  body('mentorId').isMongoId().withMessage('A valid mentor is required'),
  body('title').trim().notEmpty().withMessage('Session title is required').bail().isLength({ max: 200 }).withMessage('Session title is too long (200 characters at most)'),
  body('scheduledAt').optional({ values: 'falsy' }).custom(isDate).withMessage('Date and time must be a valid date'),
  body('description').optional().isString().withMessage('Description must be text').bail().isLength({ max: 2000 }).withMessage('Description is too long (2000 characters at most)'),
  body('duration').optional({ checkFalsy: true }).isInt({ min: 15, max: 480 }).withMessage('Duration must be a whole number of minutes between 15 and 480'),
];

// PUT /mentors/sessions/:id. Status, rating and feedback are checked in the service, because the
// right answer there depends on who is asking and on the session's current state.
const updateSessionRules = [
  body('scheduledAt').optional({ values: 'falsy' }).custom(isDate).withMessage('Date and time must be a valid date'),
  body('duration').optional({ values: 'falsy' }).isInt({ min: 15, max: 480 }).withMessage('Duration must be a whole number of minutes between 15 and 480'),
  body('meetLink')
    .optional({ values: 'falsy' })
    .isString().withMessage('Meeting link must be text').bail()
    .isLength({ max: 500 }).withMessage('Meeting link is too long (500 characters at most)').bail()
    .custom(isHttpUrl).withMessage('Meeting link must start with http:// or https://'),
  body('notes').optional().isString().withMessage('Notes must be text').bail().isLength({ max: 2000 }).withMessage('Notes are too long (2000 characters at most)'),
];

// /mentors/sessions/:id. An id that cannot be a session id is a plain "not found".
const sessionIdParam = validate.idParam('Session not found');

module.exports = { bookSessionRules, updateSessionRules, sessionIdParam };
