// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const groupsService = require('./studyGroups.service');

exports.createGroup = asyncHandler(async (req, res) => {
  const group = await groupsService.createGroup(req.user, req.body);
  res.status(201).json({ group });
});

exports.getGroups = asyncHandler(async (req, res) => {
  res.json(await groupsService.listGroups(req.query));
});

exports.getMyGroups = asyncHandler(async (req, res) => {
  res.json(await groupsService.listMyGroups(req.user));
});

exports.joinGroup = asyncHandler(async (req, res) => {
  res.json(await groupsService.toggleMembership(req.user, req.params.id, req.io));
});

exports.sendMessage = asyncHandler(async (req, res) => {
  res.json(await groupsService.addMessage(req.user, req.params.id, req.body.content, req.io));
});

exports.getGroup = asyncHandler(async (req, res) => {
  res.json({ group: await groupsService.getGroup(req.user, req.params.id) });
});
