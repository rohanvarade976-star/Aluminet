/**
 * Auth: register, login, token refresh, logout, email verification and password reset.
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../users/users.model');
const ApiError = require('../../utils/ApiError');
const { awardAchievement } = require('../achievements/achievements.service');
const { sendEmail, isEmailConfigured } = require('../../services/emailService');
const { recordLoginFailure, clearLoginFailures } = require('../../middleware/fraud.middleware');

const DEMO_PASSWORD_ERROR = "Demo accounts can't change their password";

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const MAX_ACTIVE_SESSIONS = 5;

const appendRefreshToken = (existing = [], token) => {
  const next = existing.filter((t) => t && t !== token);
  next.push(token);
  return next.slice(-MAX_ACTIVE_SESSIONS);
};
const clientUrl = () => process.env.CLIENT_URL || 'http://localhost:5173';

const generateTokens = (userId) => {
  const accessToken = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '15m' }
  );
  const refreshToken = jwt.sign(
    { id: userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d' }
  );
  return { accessToken, refreshToken };
};

async function register({ name, email, password, role, department, graduationYear }) {
  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) throw ApiError.badRequest('Email already registered');

  // Email verification token (only its hash is stored)
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: role === 'admin' ? 'student' : (role || 'student'), // nobody can register as admin
      department: department || '',
      graduationYear: graduationYear || null,
      isVerified: false,
      emailVerifyToken: sha256(rawToken),
      emailVerifyExpires: tokenExpiry,
    });
  } catch (err) {
    if (err.code === 11000) throw ApiError.badRequest('Email already registered');
    if (err.name === 'ValidationError') throw ApiError.badRequest(err.message);
    throw err;
  }

  // Send verification email (non-blocking: don't fail registration if email fails)
  const verifyUrl = `${clientUrl()}/verify-email/${rawToken}`;
  sendEmail({
    to: user.email,
    recipient: user,
    subject: '✉️ Verify your AlumiNet account',
    html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;padding:24px">
        <h2 style="color:#4f46e5">Welcome to AlumiNet, ${user.name}! 🎓</h2>
        <p>Please verify your email to activate your account.</p>
        <a href="${verifyUrl}" style="display:inline-block;background:#4f46e5;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px">
          Verify Email
        </a>
        <p style="color:#64748b;font-size:13px;margin-top:16px">This link expires in 24 hours.</p>
      </div>`
  }).catch((err) => console.warn('Email send failed (non-critical):', err.message));

  const { accessToken, refreshToken } = generateTokens(user._id);
  await User.findByIdAndUpdate(user._id, { refreshToken, refreshTokens: [refreshToken] });

  return {
    message: 'Registration successful! Please verify your email.',
    accessToken,
    refreshToken,
    user: user.toSafeObject(),
  };
}

// A failed login is a 401, or a 429 (with Retry-After) when this failure triggers the IP + email lockout.
// `client` only needs the caller's ip.
async function failLogin(client, email, userId) {
  if (await recordLoginFailure(client, email, userId)) {
    const lockedOut = new ApiError(429, 'Too many failed login attempts. Try again later.');
    lockedOut.headers = { 'Retry-After': '900' };
    throw lockedOut;
  }
  throw ApiError.unauthorized('Invalid credentials');
}

async function login({ email, password }, client) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return failLogin(client, email);
  if (!user.isActive) throw ApiError.unauthorized('Account deactivated. Contact admin.');

  const isMatch = await user.comparePassword(password);
  if (!isMatch) return failLogin(client, email, user._id);
  clearLoginFailures(client, email);

  const { accessToken, refreshToken } = generateTokens(user._id);
  await User.findByIdAndUpdate(user._id, {
    refreshToken,
    refreshTokens: appendRefreshToken(user.refreshTokens, refreshToken),
    lastLogin: new Date(),
    $inc: { loginCount: 1 },
  });

  // Award first_login achievement (idempotent: only fires once)
  awardAchievement(user._id, 'first_login', null).catch(() => {});

  return { accessToken, refreshToken, user: user.toSafeObject() };
}

// Swap a valid refresh token for a new pair (the old refresh token stops working)
async function refresh(refreshToken) {
  if (!refreshToken) throw ApiError.unauthorized('No refresh token');
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id);
    const validTokens = new Set([...(user?.refreshTokens || []), user?.refreshToken].filter(Boolean));
    if (!user || !validTokens.has(refreshToken)) throw ApiError.unauthorized('Invalid refresh token');

    const tokens = generateTokens(user._id);
    const rotated = (user.refreshTokens || []).filter((t) => t && t !== refreshToken);
    await User.findByIdAndUpdate(user._id, {
      refreshToken: tokens.refreshToken,
      refreshTokens: appendRefreshToken(rotated, tokens.refreshToken),
    });
    return tokens;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }
}

async function verifyEmail(token) {
  const user = await User.findOne({ emailVerifyToken: sha256(token), emailVerifyExpires: { $gt: Date.now() } });
  if (!user) throw ApiError.badRequest('Invalid or expired verification link');

  user.isVerified = true;
  user.emailVerifyToken = undefined;
  user.emailVerifyExpires = undefined;
  await user.save();
  return { message: 'Email verified successfully! You can now log in.' };
}

async function logout(user) {
  await User.findByIdAndUpdate(user._id, { refreshToken: '', refreshTokens: [] });
  return { message: 'Logged out successfully' };
}

// Always answers the same way for unknown emails, so the form can't be used to find out who has an account
async function forgotPassword(email) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return { message: 'If that email exists, a reset link has been sent.', emailSent: true };
  if (user.isDemo) throw ApiError.forbidden(DEMO_PASSWORD_ERROR);

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = sha256(rawToken);
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1h
  await user.save();

  const resetUrl = `${clientUrl()}/reset-password/${rawToken}`;
  const emailResult = await sendEmail({
    to: user.email,
    recipient: user,
    subject: '🔑 Reset your AlumiNet password',
    html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;padding:24px">
        <h2 style="color:#4f46e5">Password Reset</h2>
        <p>Click the link below to reset your password. This link expires in 1 hour.</p>
        <a href="${resetUrl}" style="display:inline-block;background:#4f46e5;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px">
          Reset Password
        </a>
        <p style="color:#64748b;font-size:13px;margin-top:16px">If you did not request this, ignore this email.</p>
      </div>`
  });

  const isDev = process.env.NODE_ENV !== 'production';
  if (!emailResult.ok) {
    console.warn('⚠️ Password reset email not sent:', emailResult.error || 'SMTP not configured');
    if (isDev) console.log('🔗 Dev reset link (copy to browser):', resetUrl);
  }

  return {
    message: emailResult.ok
      ? 'If that email exists, a reset link has been sent.'
      : 'Reset link created. Email could not be sent — check server email settings or use the dev link below.',
    emailSent: emailResult.ok,
    emailConfigured: isEmailConfigured(),
    ...(isDev && !emailResult.ok ? { devResetUrl: resetUrl } : {}),
  };
}

async function resetPassword(token, password) {
  const user = await User.findOne({ passwordResetToken: sha256(token), passwordResetExpires: { $gt: Date.now() } });
  if (!user) throw ApiError.badRequest('Invalid or expired reset link');
  if (user.isDemo) throw ApiError.forbidden(DEMO_PASSWORD_ERROR);

  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.refreshToken = '';
  user.refreshTokens = [];
  await user.save();
  return { message: 'Password reset successful! Please log in.' };
}

module.exports = { register, login, refresh, verifyEmail, logout, forgotPassword, resetPassword };
