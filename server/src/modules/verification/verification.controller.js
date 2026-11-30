// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const verificationService = require('./verification.service');

exports.submitVerification = asyncHandler(async (req, res) => {
  res.json(await verificationService.submitVerification(req.user, req.files));
});

exports.getMyVerification = asyncHandler(async (req, res) => {
  res.json(await verificationService.getMyVerification(req.user));
});

// Streams the document: the service decides who may see it and where it is, this sets the safe headers
exports.getVerificationFile = asyncHandler(async (req, res) => {
  const { filePath, contentType } = await verificationService.findDocument(req.user, req.params.id, req.params.field);
  res.set({
    'Content-Type': contentType || 'application/octet-stream',
    'Content-Disposition': contentType ? 'inline' : 'attachment',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.sendFile(filePath, { dotfiles: 'deny' }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: 'File not found' });
  });
});

exports.getAllVerifications = asyncHandler(async (req, res) => {
  res.json(await verificationService.listVerifications(req.query));
});

exports.reviewVerification = asyncHandler(async (req, res) => {
  res.json(await verificationService.reviewVerification(req.user, req.params.id, req.body, req.io));
});
