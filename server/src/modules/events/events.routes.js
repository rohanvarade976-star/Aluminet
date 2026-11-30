const router = require('express').Router();
const { protect, authorize } = require('../../middleware/auth.middleware');
const { fraudDetect } = require('../../middleware/fraud.middleware');
const validate = require('../../middleware/validate');
const { createEventRules, updateEventRules, eventIdParam } = require('./events.validator');
const events = require('./events.controller');

// Authentication and role checks come first, so validation never runs for someone who may not call the route
router.get('/', protect, events.getEvents);
router.get('/:id', protect, eventIdParam, validate, events.getEvent);
router.post('/', protect, fraudDetect, authorize('alumni', 'admin'), createEventRules, validate, events.createEvent);
router.put('/:id', protect, fraudDetect, eventIdParam, updateEventRules, validate, events.updateEvent);
router.delete('/:id', protect, fraudDetect, eventIdParam, validate, events.deleteEvent);
router.post('/:id/rsvp', protect, fraudDetect, eventIdParam, validate, events.rsvpEvent);

module.exports = router;
