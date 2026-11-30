// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const usersService = require('./users.service');

exports.getProfile = asyncHandler(async (req, res) => {
  res.json({ user: await usersService.getProfile(req.user, req.params.id) });
});

exports.getMySummary = asyncHandler(async (req, res) => {
  res.json(await usersService.getMySummary(req.user));
});

exports.updateProfile = asyncHandler(async (req, res) => {
  res.json({ user: await usersService.updateProfile(req.user, req.body, req.io) });
});

exports.uploadAvatar = asyncHandler(async (req, res) => {
  res.json(await usersService.uploadAvatar(req.user, req.file));
});

exports.removeAvatar = asyncHandler(async (req, res) => {
  res.json(await usersService.removeAvatar(req.user));
});

exports.searchUsers = asyncHandler(async (req, res) => {
  res.json(await usersService.searchUsers(req.query));
});
