// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const notifications = require('./notifications.service');

exports.getUnreadCount = asyncHandler(async (req, res) => {
  res.json(await notifications.unreadCount(req.user));
});

exports.getNotifications = asyncHandler(async (req, res) => {
  res.json(await notifications.listNotifications(req.user, req.query));
});

exports.markRead = asyncHandler(async (req, res) => {
  await notifications.markAllRead(req.user);
  res.json({ message: 'All marked as read' });
});

exports.markOneRead = asyncHandler(async (req, res) => {
  await notifications.markOneRead(req.user, req.params.id);
  res.json({ message: 'Marked as read' });
});

exports.deleteNotification = asyncHandler(async (req, res) => {
  await notifications.deleteNotification(req.user, req.params.id);
  res.json({ message: 'Deleted' });
});
