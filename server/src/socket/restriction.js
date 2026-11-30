// Flagged non-admin users can't write over a socket (send / delete / typing).
const User = require('../modules/users/users.model');

const FLAG_RECHECK_MS = 60 * 1000; // how long a socket may trust its cached isFlagged value

// Returns the helpers one socket's handlers use. The flag is loaded at connect (socket.flag) and
// re-read from the database at most once a minute per socket, not on every event.
function createRestriction(socket) {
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

  return { isRestricted, denyRestricted };
}

module.exports = { createRestriction };
