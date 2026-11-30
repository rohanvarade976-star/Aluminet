// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const authService = require('./auth.service');

exports.register = asyncHandler(async (req, res) => {
  res.status(201).json(await authService.register(req.body));
});

exports.login = asyncHandler(async (req, res) => {
  res.json(await authService.login(req.body, { ip: req.ip }));
});

exports.refreshToken = asyncHandler(async (req, res) => {
  res.json(await authService.refresh(req.body.refreshToken));
});

exports.verifyEmail = asyncHandler(async (req, res) => {
  res.json(await authService.verifyEmail(req.params.token));
});

exports.logout = asyncHandler(async (req, res) => {
  res.json(await authService.logout(req.user));
});

exports.getMe = (req, res) => {
  res.json({ user: req.user.toSafeObject() });
};

exports.forgotPassword = asyncHandler(async (req, res) => {
  res.json(await authService.forgotPassword(req.body.email));
});

exports.resetPassword = asyncHandler(async (req, res) => {
  res.json(await authService.resetPassword(req.params.token, req.body.password));
});
