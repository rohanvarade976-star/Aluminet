const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { protect } = require('../../middleware/auth.middleware');
const { loginGuard } = require('../../middleware/fraud.middleware');
const validate = require('../../middleware/validate');
const { registerRules, loginRules, forgotPasswordRules, resetPasswordRules } = require('./auth.validator');
const auth = require('./auth.controller');

// Strict in production, relaxed elsewhere; override with AUTH_RATE_LIMIT_MAX
const isProd = process.env.NODE_ENV === 'production';
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10) || (isProd ? 10 : 1000),
  message: { error: 'Too many requests from this IP, please try again after 15 minutes' }
});

router.post('/register', authLimiter, registerRules, validate, auth.register);
// loginGuard (the failed-login lockout) runs before validation, so a locked-out caller gets 429 whatever they send
router.post('/login', authLimiter, loginGuard, loginRules, validate, auth.login);
router.post('/refresh', auth.refreshToken);
router.post('/forgot-password', authLimiter, forgotPasswordRules, validate, auth.forgotPassword);
router.post('/reset-password/:token', resetPasswordRules, validate, auth.resetPassword);
router.get('/verify-email/:token', auth.verifyEmail);
router.post('/logout', protect, auth.logout);
router.get('/me', protect, auth.getMe);

module.exports = router;
