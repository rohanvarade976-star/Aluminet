const router = require('express').Router();
const { protect } = require('../../middleware/auth.middleware');
const { fraudDetect } = require('../../middleware/fraud.middleware');
const validate = require('../../middleware/validate');
const { messageIdParam, historyRules } = require('./chat.validator');
const chat = require('./chat.controller');

router.get('/rooms', protect, chat.getMyRooms);
router.get('/rooms/:room', protect, historyRules, validate, chat.getRoomMessages);
router.delete('/messages/:id', protect, fraudDetect, messageIdParam, validate, chat.deleteMessage);

module.exports = router;
