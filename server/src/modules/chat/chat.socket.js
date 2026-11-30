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

function registerChatHandlers(io, socket, { isRestricted, denyRoom, denyRestricted }) {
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
    try {
      const message = await chatService.createMessage({ room, sender: socket.user._id, content, type, fileUrl });
      io.to(room).emit('new_message', message);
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
