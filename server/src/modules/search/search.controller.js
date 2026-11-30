// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const searchService = require('./search.service');

// GET /api/search?q=python[&limit=5]
exports.search = asyncHandler(async (req, res) => {
  res.json(await searchService.search(req.query.q, req.query.limit));
});
