const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { SECRET_USER_FIELDS, OWNER_HIDDEN_FIELDS } = require('./users.fields');
const { invalidateUserCache } = require('../../utils/userCache');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, minlength: 6 },
  role: { type: String, enum: ['student', 'alumni', 'admin'], default: 'student' },
  avatar: { type: String, default: '' },
  isVerified: { type: Boolean, default: false },
  verificationStatus: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },
  isActive: { type: Boolean, default: true },
  isFlagged: { type: Boolean, default: false },
  isDemo: { type: Boolean, default: false }, // seeded demo account: never emailed
  fraudScore: { type: Number, default: 0 },
  department: { type: String, default: '' },
  graduationYear: { type: Number },
  bio: { type: String, default: '', maxlength: 500 },
  skills: [{ type: String }],
  interests: [{ type: String }],
  linkedIn: { type: String, default: '' },
  github: { type: String, default: '' },
  currentCompany: { type: String, default: '' },
  currentRole: { type: String, default: '' },
  location: { type: String, default: '' },
  refreshToken: { type: String, default: '' },
  refreshTokens: [{ type: String }],
  emailVerifyToken: { type: String },
  emailVerifyExpires: { type: Date },
  passwordResetToken: { type: String },
  passwordResetExpires: { type: Date },
  lastLogin: { type: Date },
  loginCount: { type: Number, default: 0 },
  points: { type: Number, default: 0 },
  coverPhoto: { type: String, default: '' },
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  // Safe to send to the owner: no secrets and no moderation fields
  [...SECRET_USER_FIELDS, ...OWNER_HIDDEN_FIELDS].forEach((f) => delete obj[f]);
  return obj;
};

// Keep the auth cache honest: any write to a user forgets that user (see utils/userCache.js).
// save() and create(), findOneAndUpdate / findByIdAndUpdate, updateOne and delete name one user; updateMany and
// deleteMany clear the whole cache.
const forgetDoc = (doc) => { if (doc) invalidateUserCache(doc._id); };
userSchema.post('save', forgetDoc);
userSchema.post('findOneAndUpdate', forgetDoc);
userSchema.post('findOneAndDelete', forgetDoc);
userSchema.post('findOneAndReplace', forgetDoc);
userSchema.post('updateOne', function () { invalidateUserCache(this.getFilter()._id); });
userSchema.post('deleteOne', { document: false, query: true }, function () { invalidateUserCache(this.getFilter()._id); });
userSchema.post('deleteOne', { document: true, query: false }, forgetDoc);
userSchema.post('replaceOne', function () { invalidateUserCache(this.getFilter()._id); });
userSchema.post('updateMany', () => invalidateUserCache());
userSchema.post('deleteMany', () => invalidateUserCache());
userSchema.post('insertMany', () => invalidateUserCache());

userSchema.index({ name: 'text', skills: 'text', currentRole: 'text' });

// Indexes (each one serves a real query)
// mentor list and AI matches: find({ role: 'alumni', verificationStatus: 'approved', isActive: true, isFlagged: false })
userSchema.index({ role: 1, verificationStatus: 1, isActive: 1 });
// admin user list (sort newest first), the 5 newest users and the signup counts on the admin dashboard
userSchema.index({ createdAt: -1 });
// achievements leaderboard: find({ isActive: true, points > 0 }).sort({ points: -1 })
userSchema.index({ isActive: 1, points: -1 });

module.exports = mongoose.model('User', userSchema);
// Note: points field added in v4 - run seed to update existing users
