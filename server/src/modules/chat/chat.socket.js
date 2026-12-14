/**
 * Chat events on a connected socket: joining and leaving rooms, sending, deleting and reading
 * messages, typing. The connection itself (login, flag check, who is online) is in src/socket/.
 *
 *   registerChatHandlers(io, socket, ctx)
 *     ctx.isRestricted()    true for a flagged non-admin user (they can't write)
 *     ctx.denyRoom(room)    tells the client it may not use that room
 *     ctx.denyRestricted()  tells the client its account is restricted
 *
 * Must be called synchronously when the socket connects, before any await, so an event the client
 * sends right after connecting is never missed.
 */
const { canAccessRoom } = require('./chat.access');
const chatService = require('./chat.service');
const { createNotification } = require('../notifications/notifications.service');

const ALLOWED_MSG_TYPES = new Set(['text', 'file', 'image']);
const MAX_MSG_LENGTH = 2000;
const MAX_FILE_URL_LENGTH = 500;
const RATE_LIMIT_MAX = 20;       // max messages per socket
const RATE_LIMIT_WINDOW_MS = 10 * 1000; // per 10 seconds

function registerChatHandlers(io, socket, { isRestricted, denyRoom, denyRestricted }) {
  const msgTimestamps = [];
  const isRateLimited = () => {
    const now = Date.now();
    while (msgTimestamps.length && now - msgTimestamps[0] > RATE_LIMIT_WINDOW_MS) {
      msgTimestamps.shift();
    }
    if (msgTimestamps.length >= RATE_LIMIT_MAX) return true;
    msgTimestamps.push(now);
    return false;
  };

  // Join a chat room
  socket.on('join_room', async (room) => {
    if (!(await canAccessRoom(socket.user, room))) return denyRoom(room);
    socket.join(room);
    socket.to(room).emit('user_joined', { user: socket.user, room });
  });

  // Leave a room
  socket.on('leave_room', (room) => {
    socket.leave(room);
    socket.to(room).emit('user_left', { user: socket.user, room });
  });

  // Join a study group room explicitly
  socket.on('join_group', async (groupId) => {
    const room = `group:${groupId}`;
    if (!(await canAccessRoom(socket.user, room))) return denyRoom(room);
    socket.join(room);
  });

  // Send chat message
  socket.on('send_message', async ({ room, content, type = 'text', fileUrl } = {}) => {
    if (await isRestricted()) return denyRestricted();
    if (!(await canAccessRoom(socket.user, room))) return denyRoom(room);
    if (isRateLimited()) {
      return socket.emit('error', { message: 'You are sending messages too fast. Please slow down.' });
    }

    const cleanContent = typeof content === 'string' ? content.trim() : '';
    if (!cleanContent) {
      return socket.emit('error', { message: 'Message cannot be empty' });
    }
    if (cleanContent.length > MAX_MSG_LENGTH) {
      return socket.emit('error', { message: `Message is too long (${MAX_MSG_LENGTH} characters max)` });
    }
    const cleanType = ALLOWED_MSG_TYPES.has(type) ? type : 'text';
    let cleanFileUrl;
    if (fileUrl !== undefined && fileUrl !== null && fileUrl !== '') {
      if (typeof fileUrl !== 'string' || fileUrl.length > MAX_FILE_URL_LENGTH || !/^https?:\/\/.+/i.test(fileUrl.trim())) {
        return socket.emit('error', { message: 'Invalid file URL' });
      }
      cleanFileUrl = fileUrl.trim();
    }

    try {
      const message = await chatService.createMessage({
        room,
        sender: socket.user._id,
        content: cleanContent,
        type: cleanType,
        fileUrl: cleanFileUrl,
      });
      io.to(room).emit('new_message', message);

      // Notify the other participant on DM rooms (<id1>_<id2>) so away/offline users see the alert
      const parts = typeof room === 'string' && !room.startsWith('group:') ? room.split('_') : [];
      if (parts.length === 2) {
        const senderId = socket.user._id.toString();
        const recipientId = parts[0] === senderId ? parts[1] : parts[1] === senderId ? parts[0] : null;
        if (recipientId) {
          createNotification({
            recipient: recipientId,
            sender: socket.user._id,
            type: 'new_message',
            title: `New message from ${socket.user.name}`,
            message: cleanContent.slice(0, 80),
            link: `/chat/${room}`,
            io,
          }).catch(() => {});
        }
      }
    } catch (err) {
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  // Delete a message via socket
  socket.on('delete_message', async ({ room, messageId } = {}) => {
    if (await isRestricted()) return denyRestricted();
    if (!(await canAccessRoom(socket.user, room))) return denyRoom(room);
    try {
      const content = await chatService.deleteMessageInRoom(socket.user, room, messageId);
      if (content === null) return;
      io.to(room).emit('message_deleted', { messageId, content });
    } catch (err) {
      console.error('Socket delete error:', err.message);
    }
  });

  // Mark messages as read
  socket.on('mark_messages_read', async ({ room } = {}) => {
    if (!(await canAccessRoom(socket.user, room))) return denyRoom(room);
    try {
      const changed = await chatService.markRoomRead(socket.user._id, room);
      if (changed > 0) socket.to(room).emit('messages_read', { room, readerId: socket.user._id });
    } catch (err) {
      console.error('Socket mark_read error:', err.message);
    }
  });

  // Typing indicator
  socket.on('typing', async ({ room, isTyping } = {}) => {
    if (await isRestricted()) return; // silent: no error event for typing (it fires on every keystroke)
    if (!(await canAccessRoom(socket.user, room))) return;
    socket.to(room).emit('user_typing', { user: socket.user, isTyping });
  });
}

module.exports = { registerChatHandlers };
