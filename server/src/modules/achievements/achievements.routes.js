const router = require('express').Router();
const { protect } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate');
const { userIdParam } = require('./achievements.validator');
const achievements = require('./achievements.controller');

router.get('/leaderboard', protect, achievements.getLeaderboard); // before /:userId
router.get('/:userId', protect, userIdParam, validate, achievements.getUserAchievements);

module.exports = router;
