// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const adminService = require('./admin.service');

exports.getDashboardStats = asyncHandler(async (req, res) => {
  res.json(await adminService.getDashboardStats());
});

exports.getAllUsers = asyncHandler(async (req, res) => {
  res.json(await adminService.listUsers(req.query));
});

exports.updateUser = asyncHandler(async (req, res) => {
  res.json({ user: await adminService.updateUser(req.user, req.params.id, req.body) });
});

exports.getFraudLogs = asyncHandler(async (req, res) => {
  res.json(await adminService.listFraudLogs());
});

exports.resolveFraudLog = asyncHandler(async (req, res) => {
  res.json({ log: await adminService.resolveFraudLog(req.user, req.params.id) });
});
