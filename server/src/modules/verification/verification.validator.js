const { body, param } = require('express-validator');
const validate = require('../../middleware/validate');

// PUT /verification/:id/review
const reviewRules = [
  ...validate.idParam('Request not found'),
  body('status').isIn(['approved', 'rejected']).withMessage('Invalid status'),
  body('reviewNote').optional().isString().withMessage('Review note must be text').bail()
    .isLength({ max: 1000 }).withMessage('Review note is too long (1000 characters at most)'),
];

// GET /verification/:id/file/:field. Anything that cannot name a document is a plain "File not found".
const documentParams = [
  param('id').isMongoId().withMessage({ status: 404, message: 'File not found' }),
  param('field').isIn(['collegeId', 'degree', 'offerLetter']).withMessage({ status: 404, message: 'File not found' }),
];

module.exports = { reviewRules, documentParams };
