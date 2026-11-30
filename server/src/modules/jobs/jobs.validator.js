const { body, param } = require('express-validator');
const JobPosting = require('./jobs.model');

// Allowed values come from the model so the two never drift apart
const TYPES = JobPosting.schema.path('type').enumValues;
const LEVELS = JobPosting.schema.path('experienceLevel').enumValues;

const required = (field, label) =>
  body(field).trim().notEmpty().withMessage(`${label} is required`).bail().isLength({ max: 5000 }).withMessage(`${label} is too long`);

// requirements and skills may arrive as an array of strings or as a single string
const stringOrStrings = (value) =>
  typeof value === 'string' || (Array.isArray(value) && value.every((v) => typeof v === 'string'));

// POST /jobs
const createJobRules = [
  required('title', 'Job title'),
  required('company', 'Company'),
  required('description', 'Description'),
  body('type').optional({ checkFalsy: true }).isIn(TYPES).withMessage(`Type must be one of: ${TYPES.join(', ')}`),
  body('experienceLevel').optional({ checkFalsy: true }).isIn(LEVELS).withMessage(`Experience level must be one of: ${LEVELS.join(', ')}`),
  body('requirements').optional().custom(stringOrStrings).withMessage('Requirements must be text or a list of text'),
  body('skills').optional().custom(stringOrStrings).withMessage('Skills must be text or a list of text'),
  body('applyEmail').optional({ checkFalsy: true }).isEmail().withMessage('Apply email must be a valid email address'),
  body('deadline').optional({ checkFalsy: true }).isISO8601().withMessage('Deadline must be a valid date'),
];

// /jobs/:id. An id that cannot be a job id is a plain "not found", as it always was.
const jobIdParam = [
  param('id').isMongoId().withMessage({ status: 404, message: 'Job not found' }),
];

module.exports = { createJobRules, jobIdParam };
