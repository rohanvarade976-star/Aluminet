const { query } = require('express-validator');

const MIN_QUERY = 2;

// GET /search?q=... : at least 2 characters (an unusable limit is not an error, it falls back to the default)
const searchRules = [
  query('q').isString().trim().isLength({ min: MIN_QUERY }).withMessage(`Search needs at least ${MIN_QUERY} characters`),
];

module.exports = { searchRules };
