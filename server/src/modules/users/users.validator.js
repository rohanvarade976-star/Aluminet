const { body } = require('express-validator');
const validate = require('../../middleware/validate');

const stringOrStrings = (value) =>
  typeof value === 'string' || (Array.isArray(value) && value.every((v) => typeof v === 'string'));

// PUT /users/profile: every field is optional, but the ones sent must be valid.
// (email, role and password are never accepted here; the service ignores them and blocks demo accounts.)
const updateProfileRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').bail().isLength({ max: 100 }).withMessage('Name is too long (100 characters at most)'),
  body('bio').optional().isString().withMessage('Bio must be text').bail().isLength({ max: 500 }).withMessage('Bio is too long (500 characters at most)'),
  body('skills').optional().custom(stringOrStrings).withMessage('Skills must be text or a list of text'),
  body('interests').optional().custom(stringOrStrings).withMessage('Interests must be text or a list of text'),
  body('graduationYear').optional({ checkFalsy: true }).isInt({ min: 1950, max: 2100 }).withMessage('Graduation year must be a valid year'),
  body(['department', 'currentCompany', 'currentRole', 'location', 'linkedIn', 'github'])
    .optional().isString().withMessage('Must be text').bail().isLength({ max: 300 }).withMessage('Is too long (300 characters at most)'),
];

// /users/:id. An id that cannot be a user id is a plain "not found".
const userIdParam = validate.idParam('User not found');

module.exports = { updateProfileRules, userIdParam };
