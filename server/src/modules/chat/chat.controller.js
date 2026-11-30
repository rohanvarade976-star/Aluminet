// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const chatService = require('./chat.service');

exports.getRoomMessages = asyncHandler(async (req, res) => {
  res.json(await chatService.getRoomMessages(req.user, req.params.room, req.query));
});

exports.getMyRooms = asyncHandler(async (req, res) => {
  res.json(await chatService.getMyRooms(req.user));
});

exports.deleteMessage = asyncHandler(async (req, res) => {
  await chatService.deleteMessage(req.user, req.params.id);
  res.json({ message: 'Deleted' });
});
