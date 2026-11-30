// Thin HTTP layer: read the request, call the service, send the response.
// Errors (ApiError from the service, anything unexpected) go to middleware/errorHandler via asyncHandler.
const asyncHandler = require('../../utils/asyncHandler');
const jobsService = require('./jobs.service');

exports.createJob = asyncHandler(async (req, res) => {
  const job = await jobsService.createJob(req.user, req.body, req.io);
  res.status(201).json({ job });
});

exports.getJobs = asyncHandler(async (req, res) => {
  res.json(await jobsService.listJobs(req.user, req.query));
});

exports.getJob = asyncHandler(async (req, res) => {
  res.json({ job: await jobsService.getJob(req.user, req.params.id) });
});

exports.applyJob = asyncHandler(async (req, res) => {
  res.json(await jobsService.toggleApply(req.user, req.params.id));
});

exports.saveJob = asyncHandler(async (req, res) => {
  res.json(await jobsService.toggleSave(req.user, req.params.id));
});

exports.deleteJob = asyncHandler(async (req, res) => {
  await jobsService.deleteJob(req.user, req.params.id);
  res.json({ message: 'Job deleted' });
});
