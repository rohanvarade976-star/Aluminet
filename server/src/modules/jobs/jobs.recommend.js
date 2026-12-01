/**
 * Jobs from our own board that fit a student, ranked by how many of the student's skills they list.
 * Used by the dashboard summary and as the honest fallback of the AI job recommendations.
 */
const JobPosting = require('./jobs.model');
const escapeRegex = require('../../utils/escapeRegex');

// Only the newest candidates are looked at, so a board with thousands of jobs is not loaded for every request
const JOB_CANDIDATES = 100;

// Open jobs that list at least one of the student's skills (case-insensitive), newest first
function findJobsSharingSkills(student, now = new Date()) {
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

// The best `limit` jobs: most shared skills first, ties go to the newest. Each gets `matchingSkills`.
async function recommendedJobsFor(student, { limit = 3, now = new Date() } = {}) {
  const jobs = await findJobsSharingSkills(student, now);
  const mySkills = new Set((student.skills || []).map((s) => s.toLowerCase().trim()));
  return jobs
    .map((job) => ({ job, shared: (job.skills || []).filter((s) => mySkills.has(s.toLowerCase().trim())) }))
    .filter((x) => x.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length || b.job.createdAt - a.job.createdAt)
    .slice(0, limit)
    .map(({ job, shared }) => ({ ...job.toObject(), matchingSkills: shared }));
}

module.exports = { recommendedJobsFor, findJobsSharingSkills };
