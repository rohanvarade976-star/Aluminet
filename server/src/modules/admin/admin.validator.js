const { body } = require('express-validator');
const validate = require('../../middleware/validate');

// PUT /admin/users/:id: every field is optional, but the ones sent must be valid
// (the service also refuses to deactivate or change the role of a demo account)
const updateUserRules = [
  ...validate.idParam('User not found'),
  body('isActive').optional().isBoolean().withMessage('isActive must be true or false'),
  body('isFlagged').optional().isBoolean().withMessage('isFlagged must be true or false'),
  body('role').optional({ checkFalsy: true }).isIn(['student', 'alumni', 'admin']).withMessage('Role must be student, alumni or admin'),
];

// PUT /admin/fraud/:id/resolve
const fraudLogIdParam = validate.idParam('Log not found');

module.exports = { updateUserRules, fraudLogIdParam };
