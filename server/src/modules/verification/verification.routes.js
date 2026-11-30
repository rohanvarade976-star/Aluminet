const router = require('express').Router();
const { protect, authorize } = require('../../middleware/auth.middleware');
const { fraudDetect } = require('../../middleware/fraud.middleware');
const validate = require('../../middleware/validate');
const { reviewRules, documentParams } = require('./verification.validator');
const { uploadMiddleware } = require('./verification.upload');
const verification = require('./verification.controller');

router.get('/me', protect, verification.getMyVerification);
// protect only: access (admin or uploader) is checked in the service, so an alumnus
// whose verification is still pending can view their own documents
router.get('/:id/file/:field', protect, documentParams, validate, verification.getVerificationFile);
router.post('/submit', protect, fraudDetect, uploadMiddleware, verification.submitVerification);
router.get('/all', protect, authorize('admin'), verification.getAllVerifications);
router.put('/:id/review', protect, authorize('admin'), reviewRules, validate, verification.reviewVerification);

module.exports = router;
