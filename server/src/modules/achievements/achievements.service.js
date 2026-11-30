/**
 * Achievements: the catalogue, awardAchievement (used by other modules when something noteworthy
 * happens), and the queries behind the achievements page and the leaderboard.
 */
const Achievement = require('./achievements.model');
const User = require('../users/users.model');
const { createNotification } = require('../notifications/notifications.service');

const ACHIEVEMENT_DEFS = {
  first_login:      { title: 'First Steps',       description: 'Logged into AlumiNet for the first time', icon: '👋', points: 10 },
  profile_complete: { title: 'Profile Pro',        description: 'Completed your profile with all details', icon: '✨', points: 25 },
  first_session:    { title: 'First Session',      description: 'Booked your first mentorship session',   icon: '🎯', points: 30 },
  five_sessions:    { title: 'Mentorship Seeker',  description: 'Completed 5 mentorship sessions',        icon: '🏆', points: 100 },
  verified:         { title: 'Verified Member',    description: 'Got your account verified by admin',     icon: '✅', points: 50 },
  first_post:       { title: 'Forum Voice',        description: 'Posted your first forum discussion',     icon: '💬', points: 20 },
  helpful_member:   { title: 'Helpful Member',     description: 'Received 10 upvotes on your posts',     icon: '⭐', points: 75 },
  event_host:       { title: 'Event Host',         description: 'Hosted your first webinar or talk',     icon: '🎤', points: 60 },
  study_leader:     { title: 'Study Leader',       description: 'Created a study group with 5+ members', icon: '📚', points: 40 },
};

// Gives a user an achievement once: adds the points and notifies them. Never throws (returns null
// if it was already earned, unknown, or something failed), so callers can fire and forget.
async function awardAchievement(userId, type, io) {
  try {
    const existing = await Achievement.findOne({ user: userId, type });
    if (existing) return null;
    const def = ACHIEVEMENT_DEFS[type];
    if (!def) return null;
    const achievement = await Achievement.create({ user: userId, type, ...def });
    await User.findByIdAndUpdate(userId, { $inc: { points: def.points } });
    await createNotification({
      recipient: userId, type: 'achievement_earned',
      title: `Achievement Unlocked: ${def.title}`,
      message: `${def.icon} ${def.description} (+${def.points} points)`,
      link: `/profile/${userId}`, io
    });
    return achievement;
  } catch (err) { console.error('Achievement error:', err.message); return null; }
}

async function getUserAchievements(userId) {
  const achievements = await Achievement.find({ user: userId }).sort({ earnedAt: -1 });
  const user = await User.findById(userId).select('points');
  return { achievements, totalPoints: user?.points || 0 };
}

async function getLeaderboard() {
  const users = await User.find({ isActive: true, points: { $gt: 0 } })
    .select('name avatar role department points')
    .sort({ points: -1 })
    .limit(20);
  return { leaderboard: users };
}

module.exports = { ACHIEVEMENT_DEFS, awardAchievement, getUserAchievements, getLeaderboard };
