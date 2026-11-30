// Socket.io handshake: the client sends its access token, which is checked before the connection is
// accepted. On success socket.user (public-safe) and socket.flag (moderation flag cache) are set.
const jwt = require('jsonwebtoken');
const User = require('../modules/users/users.model');

async function authenticate(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication error'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('name avatar role isFlagged');
    if (!user) return next(new Error('User not found'));
    // socket.user is sent to other users in user_joined / user_typing events, so it must stay
    // public-safe. The flag is kept separately on socket.flag (re-checked from the DB, see restriction.js).
    const { isFlagged, ...publicUser } = user.toObject();
    socket.user = publicUser;
    socket.flag = { value: !!isFlagged, checkedAt: Date.now() };
    next();
  } catch (err) {
    next(new Error('Authentication error'));
  }
}

module.exports = { authenticate };
