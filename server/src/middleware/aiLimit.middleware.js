// A per-user limit on the endpoints that call the AI model, so one person cannot use up the shared Groq quota.
// Use after `protect`. In memory per server process (resets on restart), like the other limits.
// Max requests per user per minute: AI_RATE_LIMIT_MAX, else 10 in production and 60 elsewhere.
const WINDOW_MS = 60 * 1000;
const hits = new Map(); // user id -> timestamps of requests in the last minute

const limit = () => parseInt(process.env.AI_RATE_LIMIT_MAX, 10) || (process.env.NODE_ENV === 'production' ? 10 : 60);

// Drop idle users so the map cannot grow without bound
setInterval(() => {
  const now = Date.now();
  for (const [key, times] of hits) {
    const recent = times.filter((t) => now - t < WINDOW_MS);
    if (recent.length) hits.set(key, recent); else hits.delete(key);
  }
}, WINDOW_MS).unref();

const aiLimit = (req, res, next) => {
  const key = String(req.user?._id || req.ip);
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit()) {
    const retryAfter = Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000));
    res.set('Retry-After', String(retryAfter));
    hits.set(key, recent);
    return res.status(429).json({ error: `You are using the AI too quickly. Please wait ${retryAfter} seconds and try again.`, retryAfter });
  }
  recent.push(now);
  hits.set(key, recent);
  return next();
};

// for tests
aiLimit.reset = () => hits.clear();

module.exports = { aiLimit };
