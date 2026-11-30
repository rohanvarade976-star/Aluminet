const { body } = require('express-validator');

const passwordRule = body('password').isString().withMessage('Password is required').bail()
  .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
  .bail().isLength({ max: 128 }).withMessage('Password is too long (128 characters at most)');

// POST /auth/register (role "admin" is accepted here and quietly turned into "student" by the service)
const registerRules = [
  body('name').isString().withMessage('Name is required').bail().trim().notEmpty().withMessage('Name is required')
    .bail().isLength({ max: 100 }).withMessage('Name is too long (100 characters at most)'),
  body('email').isString().withMessage('Email is required').bail().trim().isEmail().withMessage('A valid email address is required'),
  passwordRule,
  body('role').optional({ checkFalsy: true }).isIn(['student', 'alumni', 'admin']).withMessage('Role must be student or alumni'),
  body('department').optional().isString().withMessage('Department must be text'),
  body('graduationYear').optional({ checkFalsy: true }).isInt({ min: 1950, max: 2100 }).withMessage('Graduation year must be a valid year'),
];

// POST /auth/login
const loginRules = [
  body('email').isString().withMessage('Email is required').bail().notEmpty().withMessage('Email is required'),
  body('password').isString().withMessage('Password is required').bail().notEmpty().withMessage('Password is required'),
];

// POST /auth/forgot-password
const forgotPasswordRules = [
  body('email').isString().withMessage('Email is required').bail().notEmpty().withMessage('Email is required'),
];

// POST /auth/reset-password/:token
const resetPasswordRules = [passwordRule];

module.exports = { registerRules, loginRules, forgotPasswordRules, resetPasswordRules };
