// Who is online: userId -> the socket id on record. Every change is broadcast as "online_users".
const onlineUsers = new Map();

const broadcast = (io) => io.emit('online_users', Array.from(onlineUsers.keys()));

function markOnline(io, userId, socketId) {
  onlineUsers.set(userId, socketId);
  broadcast(io);
}

// A reconnecting client's new socket can connect before the old one is reported gone, so a
// disconnect only marks the user offline if that socket is still the one on record.
function markOffline(io, userId, socketId) {
  if (onlineUsers.get(userId) === socketId) {
    onlineUsers.delete(userId);
    broadcast(io);
  }
}

module.exports = { markOnline, markOffline };
