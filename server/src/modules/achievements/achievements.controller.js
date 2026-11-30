// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const achievements = require('./achievements.service');

exports.getUserAchievements = asyncHandler(async (req, res) => {
  res.json(await achievements.getUserAchievements(req.params.userId || req.user._id));
});

exports.getLeaderboard = asyncHandler(async (req, res) => {
  res.json(await achievements.getLeaderboard());
});
