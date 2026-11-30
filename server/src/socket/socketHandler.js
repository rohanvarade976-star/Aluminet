const jwt = require('jsonwebtoken');
const User = require('../modules/users/users.model');
const StudyGroup = require('../modules/study-groups/studyGroups.model');
const { registerChatHandlers } = require('../modules/chat/chat.socket');

const FLAG_RECHECK_MS = 60 * 1000; // how long a socket may trust its cached isFlagged value

const onlineUsers = new Map(); // userId -> socketId

const initSocket = (io) => {
  // Auth middleware for socket
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication error'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('name avatar role isFlagged');
      if (!user) return next(new Error('User not found'));
      // socket.user is sent to other users in user_joined / user_typing events, so it must stay
      // public-safe. The flag is kept separately on socket.flag (re-checked from the DB, see below).
      const { isFlagged, ...publicUser } = user.toObject();
      socket.user = publicUser;
      socket.flag = { value: !!isFlagged, checkedAt: Date.now() };
      next();
    } catch (err) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    console.log(`🔌 Socket connected: ${socket.user.name}`);

    onlineUsers.set(userId, socket.id);
    io.emit('online_users', Array.from(onlineUsers.keys()));

    // Auto-join personal notification room (user:{id})
    socket.join(`user:${userId}`);

    const denyRoom = (room) =>
      socket.emit('error', { message: 'Not authorized to access this room', room });

    // Flagged non-admin users can't write (send / delete / typing). The flag is loaded at connect
    // and re-read from the database at most once a minute per socket, not on every event.
    const isRestricted = async () => {
      if (socket.user.role === 'admin') return false;
      const flag = socket.flag;
      if (Date.now() - flag.checkedAt > FLAG_RECHECK_MS) {
        flag.checkedAt = Date.now(); // set first so concurrent events don't all re-query
        try {
          const fresh = await User.findById(socket.user._id).select('isFlagged');
          flag.value = !!fresh?.isFlagged;
        } catch (err) {
          console.warn('Flag re-check failed, keeping cached value:', err.message);
        }
      }
      return flag.value;
    };
    const denyRestricted = () =>
      socket.emit('error', { message: 'Your account is restricted. Contact an admin.' });

    // Chat events live in modules/chat. Registered here, synchronously, before the first await below.
    registerChatHandlers(io, socket, { isRestricted, denyRoom, denyRestricted });

    // Disconnect. A reconnecting client's new socket can connect before the old one is reported
    // gone, so only mark the user offline if this socket is still the one on record.
    socket.on('disconnect', () => {
      if (onlineUsers.get(userId) === socket.id) {
        onlineUsers.delete(userId);
        io.emit('online_users', Array.from(onlineUsers.keys()));
      }
      console.log(`🔌 Socket disconnected: ${socket.user.name}`);
    });

    // Auto-join all study group rooms the user is a member of. This awaits the database, so it runs
    // last: every socket.on above is already registered and no early event can be missed.
    try {
      const myGroups = await StudyGroup.find({ members: socket.user._id, isActive: true }).select('_id');
      myGroups.forEach(g => socket.join(`group:${g._id}`));
    } catch (err) {
      console.warn('Could not auto-join study groups:', err.message);
    }
  });
};

module.exports = { initSocket };
