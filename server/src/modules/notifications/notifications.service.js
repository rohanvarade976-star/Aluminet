/**
 * Notifications: database logic, plus createNotification, the helper other modules use to notify a user
 * (it saves the notification and pushes it over Socket.io when an io instance is given).
 */
const Notification = require('./notifications.model');

async function listNotifications(user, { page = 1, limit = 20 }) {
  const notifications = await Notification.find({ recipient: user._id })
    .populate('sender', 'name avatar role')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit).limit(Number(limit));
  const unreadCount = await Notification.countDocuments({ recipient: user._id, isRead: false });
  return { notifications, unreadCount };
}

async function markAllRead(user) {
  await Notification.updateMany({ recipient: user._id, isRead: false }, { isRead: true });
}

async function markOneRead(id) {
  await Notification.findByIdAndUpdate(id, { isRead: true });
}

async function deleteNotification(id) {
  await Notification.findByIdAndDelete(id);
}

// Never throws: a failed notification must not break the action that triggered it
async function createNotification({ recipient, sender, type, title, message, link, meta, io }) {
  try {
    const notif = await Notification.create({ recipient, sender, type, title, message, link: link || '', meta });
    if (io) {
      const populated = await notif.populate('sender', 'name avatar');
      io.to(`user:${recipient}`).emit('new_notification', populated);
    }
    return notif;
  } catch (err) { console.error('Notif create error:', err.message); }
}

module.exports = { listNotifications, markAllRead, markOneRead, deleteNotification, createNotification };
