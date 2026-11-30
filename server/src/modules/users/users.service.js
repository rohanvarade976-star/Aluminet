/**
 * Users: profiles, the profile photo, the student dashboard summary and people search.
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const User = require('./users.model');
const { PUBLIC_USER_SELECT, FULL_USER_SELECT, OWNER_USER_SELECT } = require('./users.fields');
const ApiError = require('../../utils/ApiError');
const JobPosting = require('../jobs/jobs.model');
const { awardAchievement } = require('../achievements/achievements.service');
// Avatar storage is shared infrastructure, not a module
const MentorSession = require('../mentorship/mentorship.model');
const { findMatchesForStudent, clearMatchCache } = require('../mentorship/matching.engine');
const escapeRegex = require('../../utils/escapeRegex');
const { saveAvatar, deleteAvatar, detectImageType } = require('../../services/storage');

// What a user may change on their own profile (never email, role or password)
const PROFILE_UPDATE_FIELDS = ['name', 'bio', 'skills', 'interests', 'department',
  'graduationYear', 'currentCompany', 'currentRole', 'location', 'linkedIn', 'github'];

// Profile fields that count toward completeness, with a label for the "missing" list
const PROFILE_FIELDS = [
  ['bio', 'Bio'], ['skills', 'Skills'], ['interests', 'Interests'], ['department', 'Department'],
  ['graduationYear', 'Graduation year'], ['linkedIn', 'LinkedIn'], ['github', 'GitHub'], ['avatar', 'Profile photo'],
];

// Admins see everything except secrets, the owner sees that minus moderation fields, others see public fields only
async function getProfile(viewer, id) {
  const isAdmin = viewer.role === 'admin';
  const isOwner = viewer._id.toString() === id;
  const user = await User.findById(id)
    .select(isAdmin ? FULL_USER_SELECT : isOwner ? OWNER_USER_SELECT : PUBLIC_USER_SELECT);
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

// Open jobs that list at least one of the student's skills (case-insensitive), newest first. Only the newest
// JOB_CANDIDATES are looked at, so a board with thousands of jobs is not loaded for every dashboard visit.
const JOB_CANDIDATES = 100;
function findJobsSharingSkills(student, now) {
  const skills = (student.skills || []).map((s) => s.trim()).filter(Boolean);
  if (!skills.length) return Promise.resolve([]);
  return JobPosting.find({
    isActive: true,
    $or: [{ deadline: { $exists: false } }, { deadline: null }, { deadline: { $gte: now } }],
    skills: { $in: skills.map((s) => new RegExp(`^\\s*${escapeRegex(s)}\\s*$`, 'i')) },
  })
    .select('title company location type skills salary deadline applyLink applyEmail experienceLevel createdAt')
    .sort({ createdAt: -1 })
    .limit(JOB_CANDIDATES);
}

// Dashboard numbers for the logged-in student
async function getMySummary(student) {
  const now = new Date();
  const mine = { mentee: student._id };

  const [upcomingSessions, completedSessions, matches, next, jobs] = await Promise.all([
    MentorSession.countDocuments({ ...mine, status: { $in: ['pending', 'confirmed'] }, scheduledAt: { $gte: now } }),
    MentorSession.countDocuments({ ...mine, status: 'completed' }),
    findMatchesForStudent(student),
    MentorSession.findOne({ ...mine, status: 'confirmed', scheduledAt: { $gte: now } })
      .sort({ scheduledAt: 1 })
      .populate('mentor', 'name avatar currentRole currentCompany'),
    findJobsSharingSkills(student, now),
  ]);

  // Profile completeness
  const filled = (key) => {
    const v = student[key];
    return Array.isArray(v) ? v.length > 0 : !!v;
  };
  const missing = PROFILE_FIELDS.filter(([key]) => !filled(key)).map(([, label]) => label);
  const profileCompleteness = {
    percent: Math.round(((PROFILE_FIELDS.length - missing.length) / PROFILE_FIELDS.length) * 100),
    missing,
  };

  const nextSession = next && {
    _id: next._id, title: next.title, scheduledAt: next.scheduledAt, duration: next.duration, meetLink: next.meetLink,
    mentor: next.mentor && {
      _id: next.mentor._id, name: next.mentor.name, avatar: next.mentor.avatar,
      currentRole: next.mentor.currentRole, currentCompany: next.mentor.currentCompany,
    },
  };

  // Up to 3 open jobs sharing the most skills with the student (case-insensitive); ties go to the newest
  const mySkills = new Set((student.skills || []).map((s) => s.toLowerCase().trim()));
  const recommendedJobs = jobs
    .map((job) => ({ job, shared: (job.skills || []).filter((s) => mySkills.has(s.toLowerCase().trim())) }))
    .filter((x) => x.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length || b.job.createdAt - a.job.createdAt)
    .slice(0, 3)
    .map(({ job, shared }) => ({ ...job.toObject(), matchingSkills: shared }));

  return {
    upcomingSessions, completedSessions, matchCount: matches.length, topMatches: matches.slice(0, 3),
    points: student.points || 0,
    profileCompleteness, nextSession: nextSession || null, recommendedJobs,
  };
}

async function updateProfile(user, input, io) {
  // Demo accounts keep their login details; the other profile fields stay editable
  if (user.isDemo && ['email', 'role', 'password'].some((k) => input[k] !== undefined)) {
    throw ApiError.forbidden("Demo accounts can't change their email, role or password");
  }
  const updates = {};
  PROFILE_UPDATE_FIELDS.forEach((key) => { if (input[key] !== undefined) updates[key] = input[key]; });

  const updatedUser = await User.findByIdAndUpdate(user._id, updates, { new: true }).select(OWNER_USER_SELECT);
  clearMatchCache(user._id); // skills or interests may have changed

  // Award profile_complete if all key fields are filled
  const updated = await User.findById(user._id);
  const isComplete = updated.bio && updated.skills?.length > 0 && updated.department && updated.currentRole;
  if (isComplete) awardAchievement(user._id, 'profile_complete', io).catch(() => {});

  return updatedUser;
}

async function uploadAvatar(user, file) {
  if (!file) throw ApiError.badRequest('No image uploaded');

  // The Content-Type header is client-supplied, so check what the bytes really are
  const type = detectImageType(file.buffer);
  if (!type) throw ApiError.badRequest('Only JPG, PNG and WebP images are allowed');

  const avatarUrl = await saveAvatar({ buffer: file.buffer, mimetype: type, userId: user._id });
  const previous = user.avatar;

  const updated = await User.findByIdAndUpdate(user._id, { avatar: avatarUrl }, { new: true }).select(OWNER_USER_SELECT);

  // Replacing a photo removes the old file (a no-op for DiceBear and other external URLs)
  if (previous && previous !== avatarUrl) await deleteAvatar(previous);

  return { message: 'Avatar updated successfully', user: updated, avatarUrl };
}

// Remove the profile photo; the app then shows the user's initials
async function removeAvatar(user) {
  const previous = user.avatar;
  const updated = await User.findByIdAndUpdate(user._id, { avatar: '' }, { new: true }).select(OWNER_USER_SELECT);
  if (previous) await deleteAvatar(previous);
  return { message: 'Avatar removed', user: updated, avatarUrl: '' };
}

async function searchUsers({ q, role }) {
  if (!q) return { users: [] };
  const filter = { $text: { $search: q }, isActive: true };
  if (role) filter.role = role;
  const users = await User.find(filter)
    .select('name avatar role department currentRole currentCompany')
    .limit(20);
  return { users };
}

module.exports = { getProfile, getMySummary, updateProfile, uploadAvatar, removeAvatar, searchUsers };
