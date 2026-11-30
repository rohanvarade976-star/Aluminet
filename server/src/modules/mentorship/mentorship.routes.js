const router = require('express').Router();
const { protect, authorize } = require('../../middleware/auth.middleware');
const { fraudDetect } = require('../../middleware/fraud.middleware');
const validate = require('../../middleware/validate');
const { bookSessionRules, updateSessionRules, sessionIdParam } = require('./mentorship.validator');
const mentorship = require('./mentorship.controller');

// Authentication and role checks come first, so validation never runs for someone who may not call the route
router.get('/', protect, mentorship.getAllMentors);
router.get('/matches', protect, authorize('student'), mentorship.getMatches);
router.get('/sessions', protect, mentorship.getMySessions);
router.post('/sessions', protect, fraudDetect, authorize('student'), bookSessionRules, validate, mentorship.bookSession);
router.put('/sessions/:id', protect, fraudDetect, sessionIdParam, updateSessionRules, validate, mentorship.updateSession);

module.exports = router;
