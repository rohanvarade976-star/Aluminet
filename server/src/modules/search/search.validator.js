const { query } = require('express-validator');

const MIN_QUERY = 2;
const TOO_SHORT = `Search needs at least ${MIN_QUERY} characters`;

// GET /search?q=... : at least 2 characters (an unusable limit is not an error, it falls back to the default)
const searchRules = [
  query('q').isString().withMessage(TOO_SHORT).bail().trim().isLength({ min: MIN_QUERY }).withMessage(TOO_SHORT),
];

module.exports = { searchRules };
