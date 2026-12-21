/**
 * Events: all database logic and rules (RSVP toggling and capacity, who may edit or delete).
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const Event = require('./events.model');
const ApiError = require('../../utils/ApiError');
const { parsePagination, pageInfo } = require('../../utils/paginate');
// sendEmail is still in the shared services folder
const { awardAchievement } = require('../achievements/achievements.service');
const { sendEmail } = require('../../services/emailService');

// What a client may set when creating an event (the host is always the caller)
const CREATE_FIELDS = ['title', 'description', 'type', 'scheduledAt', 'duration', 'maxAttendees', 'meetLink', 'tags', 'isPublished'];

// The only fields updateEvent accepts (host, speakers and attendees can never be changed this way)
const UPDATABLE_EVENT_FIELDS = ['title', 'description', 'type', 'scheduledAt', 'duration', 'meetLink', 'maxAttendees', 'tags', 'isPublished'];

const canManage = (event, user) => event.host.equals(user._id) || user.role === 'admin';

async function createEvent(user, input, io) {
  const data = {};
  CREATE_FIELDS.forEach((field) => { if (input[field] !== undefined) data[field] = input[field]; });

  let event;
  try {
    event = await Event.create({ ...data, host: user._id });
  } catch (err) {
    if (err.name === 'ValidationError') throw ApiError.badRequest(err.message);
    throw err;
  }
  awardAchievement(user._id, 'event_host', io).catch(() => {});
  return event;
}

async function listEvents(query) {
  const { type, status, upcoming, when } = query;
  const { page, limit, skip } = parsePagination(query);
  const filter = { isPublished: true };
  if (type) filter.type = type;
  if (status) filter.status = status;
  // upcoming=true: only events that haven't started yet (the sort below is already soonest first)
  if (upcoming === 'true') filter.scheduledAt = { $gte: new Date() };
  // when=upcoming: soonest first. when=past: already started, most recent first.
  const now = new Date();
  let order = 1;
  if (when === 'upcoming') filter.scheduledAt = { $gte: now };
  if (when === 'past') { filter.scheduledAt = { $lt: now }; order = -1; }

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate('host', 'name avatar currentRole currentCompany')
      .populate('speakers', 'name avatar currentRole')
      .sort({ scheduledAt: order })
      .skip(skip).limit(limit),
    Event.countDocuments(filter),
  ]);
  return { events, ...pageInfo({ total, page, limit }) };
}

async function getEvent(id) {
  const event = await Event.findById(id)
    .populate('host', 'name avatar bio currentRole')
    .populate('speakers', 'name avatar bio currentRole currentCompany')
    .populate('attendees', 'name avatar');
  if (!event) throw ApiError.notFound('Event not found');
  return event;
}

// RSVP, or cancel the RSVP if already registered
async function toggleRsvp(user, id) {
  const baseEvent = await Event.findById(id);
  if (!baseEvent) throw ApiError.notFound('Event not found');
  if (new Date(baseEvent.scheduledAt) < new Date()) throw ApiError.badRequest('This event has already taken place');
  if (!baseEvent.isPublished || baseEvent.status === 'cancelled') {
    throw ApiError.badRequest('This event is not open for registration');
  }

  if (baseEvent.attendees.some((a) => a.equals(user._id))) {
    await Event.findByIdAndUpdate(id, { $pull: { attendees: user._id } });
    return { message: 'RSVP cancelled', attending: false };
  }

  // Atomic capacity check: only adds the attendee while there is room
  const event = await Event.findOneAndUpdate(
    { _id: id, isPublished: true, status: { $ne: 'cancelled' }, $expr: { $lt: [{ $size: '$attendees' }, '$maxAttendees'] } },
    { $addToSet: { attendees: user._id } },
    { new: true }
  );
  if (!event) throw ApiError.badRequest('Event is full or not found');

  sendEmail({
    to: user.email,
    recipient: user,
    subject: `You're registered for: ${event.title}`,
    html: `<h3>RSVP Confirmed!</h3><p>You are registered for <strong>${event.title}</strong></p><p>Date: ${new Date(event.scheduledAt).toLocaleString()}</p>${event.meetLink ? `<p><a href="${event.meetLink}">Join Link</a></p>` : ''}`
  }).catch(() => {});

  return { message: 'RSVP confirmed!', attending: true };
}

async function updateEvent(user, id, input) {
  const event = await Event.findById(id);
  if (!event) throw ApiError.notFound('Event not found');
  if (!canManage(event, user)) throw ApiError.forbidden('Not authorized');

  // Whitelist: never host, speakers, attendees (or status/banner). Other fields in the body are ignored.
  const updates = {};
  UPDATABLE_EVENT_FIELDS.forEach((key) => { if (input[key] !== undefined) updates[key] = input[key]; });

  if (updates.maxAttendees !== undefined) {
    const max = Number(updates.maxAttendees);
    if (!Number.isInteger(max) || max < 1) {
      throw ApiError.badRequest('maxAttendees must be a whole number of at least 1');
    }
    if (max < event.attendees.length) {
      throw ApiError.badRequest(`maxAttendees cannot be lower than the current number of attendees (${event.attendees.length})`);
    }
    updates.maxAttendees = max;
  }

  Object.assign(event, updates);
  try {
    await event.save();
  } catch (err) {
    if (err.name === 'ValidationError' || err.name === 'CastError') throw ApiError.badRequest(err.message);
    throw err;
  }
  return event;
}

async function deleteEvent(user, id) {
  const event = await Event.findById(id);
  if (!event) throw ApiError.notFound('Event not found');
  if (!canManage(event, user)) throw ApiError.forbidden('Not authorized');
  await event.deleteOne();
}

module.exports = { createEvent, listEvents, getEvent, toggleRsvp, updateEvent, deleteEvent };
