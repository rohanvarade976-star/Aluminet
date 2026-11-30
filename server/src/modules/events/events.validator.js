const { body } = require('express-validator');
const validate = require('../../middleware/validate');
const Event = require('./events.model');

// Allowed values come from the model so the two never drift apart
const TYPES = Event.schema.path('type').enumValues;

// Event length in minutes
const MIN_DURATION = 15;
const MAX_DURATION = 480;
const DURATION_MESSAGE = `Duration must be a whole number of minutes between ${MIN_DURATION} and ${MAX_DURATION}`;

const isDate = (value) => !Number.isNaN(new Date(value).getTime());
const stringOrStrings = (value) =>
  typeof value === 'string' || (Array.isArray(value) && value.every((v) => typeof v === 'string'));

const text = (field, label) =>
  body(field).trim().notEmpty().withMessage(`${label} is required`).bail().isLength({ max: 5000 }).withMessage(`${label} is too long`);

// POST /events
const createEventRules = [
  text('title', 'Title'),
  text('description', 'Description'),
  body('scheduledAt').notEmpty().withMessage('Date and time are required').bail().custom(isDate).withMessage('Date and time must be a valid date'),
  body('type').optional({ checkFalsy: true }).isIn(TYPES).withMessage(`Type must be one of: ${TYPES.join(', ')}`),
  body('duration').optional({ checkFalsy: true }).isInt({ min: MIN_DURATION, max: MAX_DURATION }).withMessage(DURATION_MESSAGE),
  body('maxAttendees').optional({ checkFalsy: true }).isInt({ min: 1 }).withMessage('Max attendees must be a whole number of at least 1'),
  body('tags').optional().custom(stringOrStrings).withMessage('Tags must be text or a list of text'),
  body('isPublished').optional().isBoolean().withMessage('isPublished must be true or false'),
];

// PUT /events/:id: every field is optional, but the ones sent must be valid.
// (maxAttendees is checked in the service, which also compares it with the current attendee count.)
const updateEventRules = [
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
  body('description').optional().trim().notEmpty().withMessage('Description cannot be empty'),
  body('scheduledAt').optional().custom(isDate).withMessage('Date and time must be a valid date'),
  body('type').optional().isIn(TYPES).withMessage(`Type must be one of: ${TYPES.join(', ')}`),
  body('duration').optional().isInt({ min: MIN_DURATION, max: MAX_DURATION }).withMessage(DURATION_MESSAGE),
  body('tags').optional().custom(stringOrStrings).withMessage('Tags must be text or a list of text'),
  body('isPublished').optional().isBoolean().withMessage('isPublished must be true or false'),
];

// /events/:id. An id that cannot be an event id is a plain "not found".
const eventIdParam = validate.idParam('Event not found');

module.exports = { createEventRules, updateEventRules, eventIdParam };
