const router = require('express').Router();
const { protect, authorize } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate');
const { updateProfileRules, userIdParam } = require('./users.validator');
const { avatarUpload } = require('./users.upload');
const users = require('./users.controller');

router.get('/search', protect, users.searchUsers);
router.get('/me/summary', protect, authorize('student'), users.getMySummary); // before /:id
router.get('/:id', protect, userIdParam, validate, users.getProfile);
router.put('/profile', protect, updateProfileRules, validate, users.updateProfile);
router.post('/avatar', protect, avatarUpload, users.uploadAvatar);
router.delete('/avatar', protect, users.removeAvatar);

module.exports = router;
