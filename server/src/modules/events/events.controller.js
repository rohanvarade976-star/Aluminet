// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const eventsService = require('./events.service');

exports.createEvent = asyncHandler(async (req, res) => {
  const event = await eventsService.createEvent(req.user, req.body, req.io);
  res.status(201).json({ event });
});

exports.getEvents = asyncHandler(async (req, res) => {
  res.json(await eventsService.listEvents(req.query));
});

exports.getEvent = asyncHandler(async (req, res) => {
  res.json({ event: await eventsService.getEvent(req.params.id) });
});

exports.rsvpEvent = asyncHandler(async (req, res) => {
  res.json(await eventsService.toggleRsvp(req.user, req.params.id));
});

exports.updateEvent = asyncHandler(async (req, res) => {
  res.json({ event: await eventsService.updateEvent(req.user, req.params.id, req.body) });
});

exports.deleteEvent = asyncHandler(async (req, res) => {
  await eventsService.deleteEvent(req.user, req.params.id);
  res.json({ message: 'Event deleted' });
});
