const router = require('express').Router();
const { protect } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate');
const { notificationIdParam } = require('./notifications.validator');
const notifications = require('./notifications.controller');

router.get('/', protect, notifications.getNotifications);
router.get('/unread-count', protect, notifications.getUnreadCount);
router.put('/read-all', protect, notifications.markRead);
router.put('/:id/read', protect, notificationIdParam, validate, notifications.markOneRead);
router.delete('/:id', protect, notificationIdParam, validate, notifications.deleteNotification);

module.exports = router;
