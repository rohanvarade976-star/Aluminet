// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const mentorship = require('./mentorship.service');

exports.getMatches = asyncHandler(async (req, res) => {
  res.json(await mentorship.getMatches(req.user));
});

exports.getAllMentors = asyncHandler(async (req, res) => {
  res.json(await mentorship.listMentors(req.query));
});

exports.bookSession = asyncHandler(async (req, res) => {
  const session = await mentorship.bookSession(req.user, req.body, req.io);
  res.status(201).json({ session });
});

exports.getMySessions = asyncHandler(async (req, res) => {
  res.json(await mentorship.listMySessions(req.user, req.query));
});

exports.updateSession = asyncHandler(async (req, res) => {
  res.json({ session: await mentorship.updateSession(req.user, req.params.id, req.body, req.io) });
});
