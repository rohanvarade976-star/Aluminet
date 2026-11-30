/**
 * Chat: message history, the user's conversation list, and message changes
 * (used by both the REST routes and the Socket.io handlers in chat.socket.js).
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const Message = require('./chat.model');
const { canAccessRoom } = require('./chat.access');
const User = require('../users/users.model');
const ApiError = require('../../utils/ApiError');

// Messages of a room, oldest first. Only people who may be in that room can read it.
async function getRoomMessages(user, room, { page = 1, limit = 50 }) {
  if (!(await canAccessRoom(user, room))) throw ApiError.forbidden('Not authorized to access this room');
  const messages = await Message.find({ room })
    .populate('sender', 'name avatar role')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit).limit(Number(limit));
  return { messages: messages.reverse() };
}

// One entry per conversation the user is part of (latest message first), with the other person for direct rooms
async function getMyRooms(user) {
  const userId = user._id.toString();

  let rooms = await Message.aggregate([
    {
      $match: {
        $or: [
          { sender: user._id },
          { room: { $regex: `^${userId}_[0-9a-f]{24}$` } },
          { room: { $regex: `^[0-9a-f]{24}_${userId}$` } }
        ]
      }
    },
    { $sort: { createdAt: 1 } },
    { $group: { _id: '$room', lastMessage: { $last: '$content' }, lastAt: { $last: '$createdAt' } } },
    { $sort: { lastAt: -1 } }
  ]);

  // Populate other user details for private rooms
  rooms = await Promise.all(rooms.map(async (room) => {
    if (room._id.includes('_')) {
      const parts = room._id.split('_');
      if (parts.length === 2) {
        const otherId = parts[0] === userId ? parts[1] : parts[0];
        try {
          const otherUser = await User.findById(otherId).select('name avatar role');
          if (otherUser) return { ...room, otherUser };
        } catch (e) { /* not a user id: leave the room without otherUser */ }
      }
    }
    return room;
  }));

  return { rooms };
}

// REST delete: the sender or an admin. The message stays, its text is replaced.
async function deleteMessage(user, id) {
  const msg = await Message.findById(id);
  if (!msg) throw ApiError.notFound('Message not found');
  if (!msg.sender.equals(user._id) && user.role !== 'admin') throw ApiError.forbidden('Not authorized');
  msg.isDeleted = true;
  msg.content = 'This message was deleted';
  await msg.save();
}

// ── Used by the socket handlers ──────────────────────────────────

async function createMessage({ room, sender, content, type, fileUrl }) {
  const message = await Message.create({ room, sender, content, type, fileUrl });
  return message.populate('sender', 'name avatar role');
}

// Returns the new text, or null when the message does not exist, is in another room, or is not the caller's
async function deleteMessageInRoom(user, room, messageId) {
  const msg = await Message.findById(messageId);
  if (!msg || msg.room !== room) return null;
  if (!msg.sender.equals(user._id) && user.role !== 'admin') return null;
  msg.isDeleted = true;
  msg.content = '🚫 This message was deleted';
  await msg.save();
  return msg.content;
}

// Marks everyone else's messages in the room as read by this user; returns how many changed
async function markRoomRead(userId, room) {
  const result = await Message.updateMany(
    { room, sender: { $ne: userId }, readBy: { $ne: userId } },
    { $addToSet: { readBy: userId } }
  );
  return result.modifiedCount;
}

module.exports = { getRoomMessages, getMyRooms, deleteMessage, createMessage, deleteMessageInRoom, markRoomRead };
