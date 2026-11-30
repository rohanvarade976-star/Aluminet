const mongoose = require('mongoose');

const resumeAnalysisSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resumeUrl: { type: String, required: true },
  resumeText: { type: String, default: '' },
  analysis: {
    overallScore: { type: Number, default: 0 },
    atsScore: { type: Number, default: 0 },
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    suggestions: [{ type: String }],
    missingSkills: [{ type: String }],
    recommendedRoles: [{ type: String }],
    keywordsFound: [{ type: String }],
    keywordsMissing: [{ type: String }],
    summary: { type: String, default: '' },
  },
  rawResponse: { type: String, default: '' },
}, { timestamps: true });

// Indexes (each one serves a real query)
// the user's latest resume analysis: findOne({ user }) and the upsert by user (one per user)
resumeAnalysisSchema.index({ user: 1 }, { unique: true });

module.exports = mongoose.model('ResumeAnalysis', resumeAnalysisSchema);
