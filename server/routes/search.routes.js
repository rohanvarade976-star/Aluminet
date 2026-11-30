const router = require('express').Router();
const { search } = require('../controllers/search.controller');
const { protect } = require('../middleware/auth.middleware');

// Plain protect: four indexed-style reads, no LLM or other per-call cost, so no fraudDetectCostly
router.get('/', protect, search);

module.exports = router;
