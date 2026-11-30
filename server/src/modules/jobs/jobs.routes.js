const router = require('express').Router();
const { protect, authorize } = require('../../middleware/auth.middleware');
const { fraudDetect } = require('../../middleware/fraud.middleware');
const validate = require('../../middleware/validate');
const { createJobRules, jobIdParam } = require('./jobs.validator');
const jobs = require('./jobs.controller');

// Authentication and role checks come first, so validation never runs for someone who may not call the route
router.get('/', protect, jobs.getJobs);
router.get('/:id', protect, jobIdParam, validate, jobs.getJob);
router.post('/', protect, fraudDetect, authorize('alumni', 'admin'), createJobRules, validate, jobs.createJob);
router.post('/:id/apply', protect, fraudDetect, authorize('student'), jobIdParam, validate, jobs.applyJob);
router.post('/:id/save', protect, fraudDetect, jobIdParam, validate, jobs.saveJob);
router.delete('/:id', protect, fraudDetect, jobIdParam, validate, jobs.deleteJob);

module.exports = router;
