const User = require('../models/User');
const MentorSession = require('../models/MentorSession');
const JobPosting = require('../modules/jobs/jobs.model');
const { findMatchesForStudent } = require('../services/matchingEngine');
const { saveAvatar, deleteAvatar, detectImageType } = require('../services/storage');
const { awardAchievement } = require('../modules/achievements/achievements.service');
const { PUBLIC_USER_SELECT, FULL_USER_SELECT, OWNER_USER_SELECT } = require('../utils/userFields');

exports.getProfile = async (req, res) => {
  try {
    // Admins: everything except secrets. Owner: that minus moderation fields. Others: public fields only.
    const isAdmin = req.user.role === 'admin';
    const isOwner = req.user._id.toString() === req.params.id;
    const user = await User.findById(req.params.id)
      .select(isAdmin ? FULL_USER_SELECT : isOwner ? OWNER_USER_SELECT : PUBLIC_USER_SELECT);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Profile fields that count toward completeness, with a label for the "missing" list
const PROFILE_FIELDS = [
  ['bio', 'Bio'], ['skills', 'Skills'], ['interests', 'Interests'], ['department', 'Department'],
  ['graduationYear', 'Graduation year'], ['linkedIn', 'LinkedIn'], ['github', 'GitHub'], ['avatar', 'Profile photo'],
];

// Dashboard numbers for the logged-in student
exports.getMySummary = async (req, res) => {
  try {
    const student = req.user;
    const now = new Date();
    const mine = { mentee: student._id };

    const [upcomingSessions, completedSessions, matches, next, jobs] = await Promise.all([
      MentorSession.countDocuments({ ...mine, status: { $in: ['pending', 'confirmed'] }, scheduledAt: { $gte: now } }),
      MentorSession.countDocuments({ ...mine, status: 'completed' }),
      findMatchesForStudent(student),
      MentorSession.findOne({ ...mine, status: 'confirmed', scheduledAt: { $gte: now } })
        .sort({ scheduledAt: 1 })
        .populate('mentor', 'name avatar currentRole currentCompany'),
      JobPosting.find({ isActive: true, $or: [{ deadline: { $exists: false } }, { deadline: null }, { deadline: { $gte: now } }] })
        .select('title company location type skills salary deadline applyLink applyEmail experienceLevel createdAt'),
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

    res.json({
      upcomingSessions, completedSessions, matchCount: matches.length, points: student.points || 0,
      profileCompleteness, nextSession: nextSession || null, recommendedJobs,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    // Demo accounts keep their login details; the other profile fields stay editable
    if (req.user.isDemo && ['email', 'role', 'password'].some((k) => req.body[k] !== undefined)) {
      return res.status(403).json({ error: "Demo accounts can't change their email, role or password" });
    }
    const allowed = ['name', 'bio', 'skills', 'interests', 'department',
      'graduationYear', 'currentCompany', 'currentRole', 'location', 'linkedIn', 'github'];
    const updates = {};
    allowed.forEach(key => {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    });
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true })
      .select(OWNER_USER_SELECT);

    // Award profile_complete if all key fields are filled
    const updated = await User.findById(req.user._id);
    const isComplete = updated.bio && updated.skills?.length > 0
      && updated.department && updated.currentRole;
    if (isComplete) {
      awardAchievement(req.user._id, 'profile_complete', req.io).catch(() => {});
    }

    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.uploadAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

    // The Content-Type header is client-supplied, so check what the bytes really are
    const type = detectImageType(req.file.buffer);
    if (!type) return res.status(400).json({ error: 'Only JPG, PNG and WebP images are allowed' });

    const avatarUrl = await saveAvatar({ buffer: req.file.buffer, mimetype: type, userId: req.user._id });
    const previous = req.user.avatar;

    const user = await User.findByIdAndUpdate(req.user._id, { avatar: avatarUrl }, { new: true })
      .select(OWNER_USER_SELECT);

    // Replacing a photo removes the old file (a no-op for DiceBear and other external URLs)
    if (previous && previous !== avatarUrl) await deleteAvatar(previous);

    res.json({ message: 'Avatar updated successfully', user, avatarUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Remove the profile photo; the app then shows the user's initials
exports.removeAvatar = async (req, res) => {
  try {
    const previous = req.user.avatar;
    const user = await User.findByIdAndUpdate(req.user._id, { avatar: '' }, { new: true })
      .select(OWNER_USER_SELECT);
    if (previous) await deleteAvatar(previous);
    res.json({ message: 'Avatar removed', user, avatarUrl: '' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.searchUsers = async (req, res) => {
  try {
    const { q, role } = req.query;
    if (!q) return res.json({ users: [] });
    const filter = {
      $text: { $search: q },
      isActive: true
    };
    if (role) filter.role = role;
    const users = await User.find(filter)
      .select('name avatar role department currentRole currentCompany')
      .limit(20);
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
