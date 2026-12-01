/**
 * Chat: message history, the user's conversation list, and message changes
 * (used by both the REST routes and the Socket.io handlers in chat.socket.js).
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const mongoose = require('mongoose');
const Message = require('./chat.model');
const { canAccessRoom } = require('./chat.access');
const User = require('../users/users.model');
const ApiError = require('../../utils/ApiError');
const { parsePagination } = require('../../utils/paginate');

const HISTORY_DEFAULT_LIMIT = 30;

// A page of a room's history, oldest first, for infinite scroll upwards. Only people who may be in that room can read it.
//   no cursor:     the newest `limit` messages (default 30, max 50)
//   ?before=<id>:  the `limit` messages just older than that message (which must be in this room)
// Answers { messages, hasMore, nextBefore }: pass nextBefore as ?before= to load the next older page.
async function getRoomMessages(user, room, query) {
  if (!(await canAccessRoom(user, room))) throw ApiError.forbidden('Not authorized to access this room');
  const { limit } = parsePagination({ limit: query.limit }, { defaultLimit: HISTORY_DEFAULT_LIMIT });

  const filter = { room };
  if (query.before !== undefined) {
    const cursor = await Message.findOne({ _id: query.before, room }).select('createdAt');
    if (!cursor) throw ApiError.badRequest('before must be the id of a message in this room');
    // strictly older: earlier time, or the same time and a smaller id (the sort's tie-break)
    filter.$or = [{ createdAt: { $lt: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }];
  }

  const found = await Message.find(filter)
    .populate('sender', 'name avatar role')
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1); // one extra tells us whether anything older is left
  const hasMore = found.length > limit;
  const messages = found.slice(0, limit).reverse();
  return { messages, hasMore, nextBefore: messages.length ? messages[0]._id : null };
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
    { $sort: { createdAt: -1, _id: -1 } },
    { $group: { _id: '$room', lastMessage: { $first: '$content' }, lastAt: { $first: '$createdAt' } } },
    { $sort: { lastAt: -1 } }
  ]);

  // Other user's details for the private rooms: one query for all of them
  const otherId = (room) => {
    if (!room._id.includes('_')) return null;
    const parts = room._id.split('_');
    if (parts.length !== 2) return null;
    return parts[0] === userId ? parts[1] : parts[0];
  };
  const ids = [...new Set(rooms.map(otherId).filter((id) => id && mongoose.isValidObjectId(id)))];
  const others = ids.length ? await User.find({ _id: { $in: ids } }).select('name avatar role currentRole currentCompany') : [];
  const byId = new Map(others.map((u) => [u._id.toString(), u]));
  rooms = rooms.map((room) => {
    const other = byId.get(otherId(room));
    return other ? { ...room, otherUser: other } : room; // not a user id (or deleted user): no otherUser
  });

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
