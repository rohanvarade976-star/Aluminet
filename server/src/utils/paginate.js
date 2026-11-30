/**
 * One pagination convention for every list endpoint: ?page=1&limit=20.
 *
 *   const { page, limit, skip } = parsePagination(req.query);
 *   ... .skip(skip).limit(limit)
 *   return { jobs, ...pageInfo({ total, page, limit }) };   // -> { jobs, total, page, pages }
 *
 * page defaults to 1 and limit to 20; limit is capped at 50. A value that is not a whole number of at
 * least 1 (abc, 0, -3, 2.5) is ignored and the default is used instead: bad input never causes an error.
 */
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

// "7" or 7 -> 7; anything else (abc, 0, -1, 2.5, "3x", arrays) -> null
function toPositiveInt(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  if (!/^\d+$/.test(String(value))) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

function parsePagination(query = {}, { defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT } = {}) {
  const page = toPositiveInt(query.page) || 1;
  const limit = Math.min(toPositiveInt(query.limit) || defaultLimit, maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}

// The part of the response that describes the paging
function pageInfo({ total, page, limit }) {
  return { total, page, pages: Math.ceil(total / limit) };
}

module.exports = { parsePagination, pageInfo, DEFAULT_LIMIT, MAX_LIMIT };
