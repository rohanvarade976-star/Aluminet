const jwt = require('jsonwebtoken');
const User = require('../modules/users/users.model');
const { FULL_USER_SELECT, SECRET_USER_FIELDS } = require('../modules/users/users.fields');
const { getCachedUser, currentEpoch, cacheUser } = require('../utils/userCache');

const PROJECTION = Object.fromEntries(SECRET_USER_FIELDS.map((f) => [f, 0]));

// The user behind a token: from the 30-second cache, else from the database. Either way a fresh document
// (hydrated from plain data) is returned, so no request can change another request's user.
async function loadUser(id) {
  let data = getCachedUser(id);
  if (!data) {
    const readEpoch = currentEpoch();
    data = await User.findById(id).select(FULL_USER_SELECT).lean();
    if (data) cacheUser(id, data, readEpoch);
  }
  return data && User.hydrate(data, PROJECTION);
}

const protect = async (req, res, next) => {
  try {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'No token' });
    const token = auth.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await loadUser(decoded.id);
    if (!user || !user.isActive) return res.status(401).json({ error: 'Unauthorized' });
    req.user = user;
    next();
  } catch { res.status(401).json({ error: 'Invalid token' }); }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Access denied' });
  if (req.user.role === 'alumni' && req.user.verificationStatus !== 'approved') {
    return res.status(403).json({ error: 'Pending identity verification. Full access requires admin approval.' });
  }
  next();
};

module.exports = { protect, authorize };
