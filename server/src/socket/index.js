/**
 * Socket.io: the connection-level code. A module's own events live in the module
 * (modules/chat/chat.socket.js) and are registered here.
 *
 *   auth.js         JWT handshake
 *   restriction.js  moderation flag cache (flagged users can't write)
 *   presence.js     who is online
 */
const { authenticate } = require('./auth');
const { createRestriction } = require('./restriction');
const { markOnline, markOffline } = require('./presence');
const StudyGroup = require('../modules/study-groups/studyGroups.model');
const { registerChatHandlers } = require('../modules/chat/chat.socket');

const initSocket = (io) => {
  io.use(authenticate);

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    console.log(`🔌 Socket connected: ${socket.user.name}`);

    markOnline(io, userId, socket.id);

    // Auto-join personal notification room (user:{id})
    socket.join(`user:${userId}`);

    // What every module's handlers need from the connection
    const { isRestricted, denyRestricted } = createRestriction(socket);
    const denyRoom = (room) =>
      socket.emit('error', { message: 'Not authorized to access this room', room });

    // Register every handler right away, BEFORE the first await below, so an event the client
    // sends immediately after connecting is never missed. A new module with socket events adds its
    // register function here.
    registerChatHandlers(io, socket, { isRestricted, denyRoom, denyRestricted });

    socket.on('disconnect', () => {
      markOffline(io, userId, socket.id);
      console.log(`🔌 Socket disconnected: ${socket.user.name}`);
    });

    // Auto-join all study group rooms the user is a member of. This awaits the database, so it runs
    // last: every socket.on above is already registered.
    try {
      const myGroups = await StudyGroup.find({ members: socket.user._id, isActive: true }).select('_id');
      myGroups.forEach((g) => socket.join(`group:${g._id}`));
    } catch (err) {
      console.warn('Could not auto-join study groups:', err.message);
    }
  });
};

module.exports = { initSocket };
