const router = require('express').Router();
const { protect } = require('../../middleware/auth.middleware');
const { fraudDetect } = require('../../middleware/fraud.middleware');
const validate = require('../../middleware/validate');
const { createGroupRules, messageRules, groupIdParam } = require('./studyGroups.validator');
const groups = require('./studyGroups.controller');

router.get('/', protect, groups.getGroups);
router.get('/mine', protect, groups.getMyGroups); // before /:id
router.get('/:id', protect, groupIdParam, validate, groups.getGroup);
router.post('/', protect, fraudDetect, createGroupRules, validate, groups.createGroup);
router.post('/:id/join', protect, fraudDetect, groupIdParam, validate, groups.joinGroup);
router.post('/:id/messages', protect, fraudDetect, groupIdParam, messageRules, validate, groups.sendMessage);

module.exports = router;
