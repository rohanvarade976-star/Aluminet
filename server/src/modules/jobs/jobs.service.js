/**
 * Jobs: all database logic and rules. No req/res in here, so it can be reused and tested on its own.
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const JobPosting = require('./jobs.model');
const User = require('../users/users.model');
const ApiError = require('../../utils/ApiError');
const escapeRegex = require('../../utils/escapeRegex');
const { parsePagination, pageInfo } = require('../../utils/paginate');
// Notifications are not a module yet, so this still comes from the controllers folder
const { createNotification } = require('../notifications/notifications.service');

// The only fields a client may set when posting a job
const CREATE_FIELDS = [
  'title', 'company', 'location', 'type', 'experienceLevel', 'description', 'requirements',
  'skills', 'salary', 'applyLink', 'applyEmail', 'deadline', 'department',
];

// Who may see the applicant list: the poster and admins. Everyone else only gets a count plus
// whether they applied / saved, so one student can't see who else applied.
const canSeeApplicants = (job, user) => {
  const poster = job.postedBy?._id || job.postedBy;
  return user.role === 'admin' || (!!poster && poster.toString() === user._id.toString());
};

const shapeJob = (job, user) => {
  const out = job.toObject();
  const applicants = (job.applicants || []).map((a) => (a._id || a).toString());
  const me = user._id.toString();
  out.applicantCount = applicants.length;
  out.applied = applicants.includes(me);
  out.savedByMe = (job.saved || []).some((id) => id.toString() === me);
  delete out.saved;
  if (!canSeeApplicants(job, user)) delete out.applicants;
  return out;
};

async function createJob(user, input, io) {
  const data = {};
  CREATE_FIELDS.forEach((field) => { if (input[field] !== undefined) data[field] = input[field]; });

  let job;
  try {
    job = await JobPosting.create({ ...data, postedBy: user._id });
  } catch (err) {
    if (err.name === 'ValidationError') throw ApiError.badRequest(err.message);
    throw err;
  }
  await job.populate('postedBy', 'name avatar currentRole currentCompany');

  // Notify students concurrently (up to 100)
  const students = await User.find({ role: 'student', isActive: true }).select('_id').limit(100);
  await Promise.all(students.map((s) =>
    createNotification({
      recipient: s._id, sender: user._id, type: 'job_posted',
      title: `New ${job.type} at ${job.company}`,
      message: `${user.name} posted: ${job.title}`,
      link: `/jobs/${job._id}`, io,
    })
  ));

  return shapeJob(job, user);
}

async function listJobs(user, query) {
  const { type, search, department, level } = query;
  const { page, limit, skip } = parsePagination(query);
  const filter = { isActive: true };
  if (type) filter.type = type;
  if (department) filter.department = department;
  if (level) filter.experienceLevel = level;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i'); // plain text, not a pattern
    filter.$or = [{ title: re }, { company: re }, { skills: re }];
  }
  const [jobs, total] = await Promise.all([
    JobPosting.find(filter)
      .populate('postedBy', 'name avatar currentRole currentCompany')
      .sort({ createdAt: -1 })
      .skip(skip).limit(limit),
    JobPosting.countDocuments(filter),
  ]);
  return { jobs: jobs.map((j) => shapeJob(j, user)), ...pageInfo({ total, page, limit }) };
}

async function getJob(user, id) {
  const job = await JobPosting.findById(id)
    .populate('postedBy', 'name avatar currentRole currentCompany linkedIn')
    .populate('applicants', 'name avatar department graduationYear');
  // Closed postings are only visible to their poster and admins
  if (!job || (!job.isActive && !canSeeApplicants(job, user))) throw ApiError.notFound('Job not found');
  return shapeJob(job, user);
}

// Apply, or withdraw if already applied
async function toggleApply(user, id) {
  const job = await JobPosting.findById(id);
  if (!job) throw ApiError.notFound('Job not found');
  const already = job.applicants.includes(user._id);
  if (already) job.applicants.pull(user._id);
  else job.applicants.push(user._id);
  await job.save();
  return { applied: !already, count: job.applicants.length };
}

async function toggleSave(user, id) {
  const job = await JobPosting.findById(id);
  if (!job) throw ApiError.notFound('Job not found');
  const saved = job.saved.includes(user._id);
  if (saved) job.saved.pull(user._id);
  else job.saved.push(user._id);
  await job.save();
  return { saved: !saved };
}

// Only the poster or an admin may delete
async function deleteJob(user, id) {
  const job = await JobPosting.findById(id);
  if (!job) throw ApiError.notFound('Not found');
  if (!job.postedBy.equals(user._id) && user.role !== 'admin') throw ApiError.forbidden('Not authorized');
  await job.deleteOne();
}

module.exports = { createJob, listJobs, getJob, toggleApply, toggleSave, deleteJob };
