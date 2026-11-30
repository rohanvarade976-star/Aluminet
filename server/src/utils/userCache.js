/**
 * A short-lived in-memory copy of the logged-in user, so `protect` does not hit the database on every request.
 *
 * Safety rules:
 *  - An entry lives 30 seconds at most.
 *  - EVERY write to a User (save, update, delete) calls invalidateUserCache(id); see the hooks in
 *    users.model.js. A deactivated, flagged, re-roled, re-verified or logged-out user is therefore read fresh
 *    from the database on their very next request. Bulk writes (no single id) clear the whole cache.
 *  - A read that started before an invalidation is never stored (the epoch check), so a slow request cannot
 *    put stale data back after the invalidation.
 *  - The cache is per server process. Changes made by another process (for example the seed script) are
 *    visible after at most 30 seconds.
 */
const TTL_MS = 30 * 1000;
const MAX_ENTRIES = 5000;

const entries = new Map(); // user id (string) -> { data, expiresAt }
let epoch = 0;             // bumped by every invalidation

const getCachedUser = (id) => {
  const key = String(id);
  const hit = entries.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) { entries.delete(key); return null; }
  return hit.data;
};

// Call before reading the user from the database; pass the result to cacheUser afterwards.
const currentEpoch = () => epoch;

const cacheUser = (id, data, readEpoch) => {
  if (readEpoch !== epoch) return; // something changed while we were reading
  if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value);
  entries.set(String(id), { data, expiresAt: Date.now() + TTL_MS });
};

// Forget one user (or everyone, when no id is given)
const invalidateUserCache = (id) => {
  epoch += 1;
  if (id === undefined || id === null) entries.clear();
  else entries.delete(String(id));
};

module.exports = { getCachedUser, currentEpoch, cacheUser, invalidateUserCache, TTL_MS };
