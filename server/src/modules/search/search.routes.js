const router = require('express').Router();
const { protect } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate');
const { searchRules } = require('./search.validator');
const search = require('./search.controller');

// Plain protect: four indexed-style reads, no LLM or other per-call cost, so no fraudDetectCostly
router.get('/', protect, searchRules, validate, search.search);

module.exports = router;
