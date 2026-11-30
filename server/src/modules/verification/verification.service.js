/**
 * Verification: submitting identity documents, the admin review queue and the decision
 * (which updates the user, notifies and emails them), and finding a document file on disk.
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const path = require('path');
const VerificationRequest = require('./verification.model');
const User = require('../users/users.model');
const ApiError = require('../../utils/ApiError');
const { awardAchievement } = require('../achievements/achievements.service');
const { createNotification } = require('../notifications/notifications.service');
const { sendEmail } = require('../../services/emailService');
const { PRIVATE_DIR } = require('../../utils/uploadPaths');

// URL field in VerificationRequest for each :field accepted by the download route
const FILE_FIELDS = { collegeId: 'collegeIdUrl', degree: 'degreeUrl', offerLetter: 'offerLetterUrl' };
// Content types we are willing to serve inline; anything else is forced to download
const SAFE_TYPES = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

async function submitVerification(user, files = {}) {
  const current = await User.findById(user._id);
  const updateData = { user: user._id, role: current.role, status: 'pending' };

  // Stored relative to server/uploads; fetched through GET /api/verification/:id/file/:field
  if (files.collegeId?.[0]) updateData.collegeIdUrl = `private/${files.collegeId[0].filename}`;
  if (files.degree?.[0]) updateData.degreeUrl = `private/${files.degree[0].filename}`;
  if (files.offerLetter?.[0]) updateData.offerLetterUrl = `private/${files.offerLetter[0].filename}`;

  const verif = await VerificationRequest.findOneAndUpdate(
    { user: user._id }, updateData, { upsert: true, new: true }
  );
  await User.findByIdAndUpdate(user._id, { verificationStatus: 'pending' });
  return { message: 'Verification request submitted!', verif };
}

async function getMyVerification(user) {
  return { verif: await VerificationRequest.findOne({ user: user._id }) };
}

// Where a verification document lives on disk. Admins and the user who uploaded it only.
// Returns { filePath, contentType } (contentType is null for types that must be downloaded, not shown).
async function findDocument(user, id, field) {
  const urlField = FILE_FIELDS[field];
  if (!urlField) throw ApiError.notFound('File not found');
  const verif = await VerificationRequest.findById(id).select(`user ${urlField}`);
  if (!verif) throw ApiError.notFound('File not found');

  const isOwner = verif.user.toString() === user._id.toString();
  if (!isOwner && user.role !== 'admin') throw ApiError.forbidden('Not authorized to view this document');

  const stored = verif[urlField];
  if (!stored) throw ApiError.notFound('File not found');

  // basename() keeps the lookup inside PRIVATE_DIR whatever is stored (also handles legacy "/uploads/<name>")
  const filePath = path.join(PRIVATE_DIR, path.basename(stored));
  return { filePath, contentType: SAFE_TYPES[path.extname(filePath).toLowerCase()] || null };
}

async function listVerifications({ status = 'pending' }) {
  const verifs = await VerificationRequest.find({ status })
    .populate('user', 'name email avatar role department graduationYear currentCompany')
    .populate('reviewedBy', 'name')
    .sort({ createdAt: -1 });
  return { verifs };
}

// Approve or reject a request: updates the user's status and tells them (notification + email)
async function reviewVerification(admin, id, { status, reviewNote }, io) {
  const verif = await VerificationRequest.findByIdAndUpdate(
    id,
    { status, reviewNote, reviewedBy: admin._id, reviewedAt: new Date() },
    { new: true }
  ).populate('user', 'name email role isDemo');

  if (!verif) throw ApiError.notFound('Request not found');
  await User.findByIdAndUpdate(verif.user._id, { verificationStatus: status });

  if (status === 'approved') awardAchievement(verif.user._id, 'verified', io).catch(() => {});

  await createNotification({
    recipient: verif.user._id,
    sender: admin._id,
    type: status === 'approved' ? 'verification_approved' : 'verification_rejected',
    title: status === 'approved' ? '✅ Account Verified!' : '⚠️ Verification Update',
    message: status === 'approved'
      ? 'Your account has been verified. You now have full access.'
      : `Your verification was rejected. ${reviewNote ? 'Reason: ' + reviewNote : 'Please resubmit.'}`,
    link: status === 'approved' ? '/dashboard' : '/verify',
    io
  }).catch(() => {});

  const subject = status === 'approved' ? '✅ Your AlumiNet account is verified!' : '❌ AlumiNet verification update';
  const html = status === 'approved'
    ? `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;padding:24px">
        <h2 style="color:#4f46e5">Congratulations ${verif.user.name}! 🎉</h2>
        <p>Your account has been <strong>verified</strong>. You now have full access to all features.</p>
        <a href="${process.env.CLIENT_URL}/dashboard" style="display:inline-block;background:#4f46e5;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px">Go to Dashboard</a>
      </div>`
    : `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;padding:24px">
        <h2 style="color:#ef4444">Verification Update</h2>
        <p>Your request was <strong>rejected</strong>. ${reviewNote ? `Reason: ${reviewNote}` : ''}</p>
        <a href="${process.env.CLIENT_URL}/verify" style="display:inline-block;background:#4f46e5;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px">Resubmit</a>
      </div>`;

  await sendEmail({ to: verif.user.email, recipient: verif.user, subject, html });
  return { message: `Verification ${status}`, verif };
}

module.exports = { submitVerification, getMyVerification, findDocument, listVerifications, reviewVerification };
