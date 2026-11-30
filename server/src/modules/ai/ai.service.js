/**
 * AI features: chatbot, resume analysis, job recommendations, forum answer suggestions,
 * skill gap and interview questions. Prompts are in ai.prompts.js, answers used when the model
 * is unavailable are in ai.fallbacks.js, and the Groq calls are in groq.client.js.
 * Rule errors are thrown as ApiError; the controller just passes them on.
 */
const fs = require('fs');
const pdfParse = require('pdf-parse');
const ResumeAnalysis = require('./ai.model');
const { chat, jsonChat, MODELS } = require('./groq.client');
const prompts = require('./ai.prompts');
const fallbacks = require('./ai.fallbacks');
const User = require('../users/users.model');
const ForumPost = require('../forum/forum.model');
const ApiError = require('../../utils/ApiError');

// ── Chatbot ────────────────────────────────────────────────────
async function chatReply(user, { message, history = [] }) {
  try {
    const messages = prompts.chatMessages(user, history, message);
    let reply;
    try {
      reply = await chat(messages, { model: MODELS.default, maxTokens: 512 });
    } catch (apiErr) {
      console.warn('Chat API fallback triggered:', apiErr.message);
      reply = fallbacks.CHAT_REPLY;
    }
    return { reply };
  } catch (err) {
    console.error('Chat error:', err.message);
    throw new ApiError(500, 'AI service unavailable.');
  }
}

// ── Resume analyzer ───────────────────────────────────────────
async function analyzeResume(user, file) {
  if (!file) throw ApiError.badRequest('No file uploaded');
  try {
    let resumeText = '';
    try {
      if (file.mimetype === 'application/pdf') {
        const pdfData = await pdfParse(fs.readFileSync(file.path));
        resumeText = (pdfData.text || '').substring(0, 4000);
      } else {
        resumeText = fs.readFileSync(file.path, 'utf-8').substring(0, 4000);
      }
    } catch (parseErr) {
      console.warn('Resume parse warning:', parseErr.message);
      resumeText = '';
    }

    let result;
    try {
      result = await jsonChat(prompts.resumeMessages(resumeText), { maxTokens: 900 });
    } catch (apiErr) {
      console.warn('Resume analysis API fallback triggered:', apiErr.message);
      result = null;
    }
    const analysis = result || fallbacks.RESUME_ANALYSIS;

    try { fs.unlinkSync(file.path); } catch {}
    const saved = await ResumeAnalysis.findOneAndUpdate(
      { user: user._id },
      { user: user._id, resumeUrl: `private/${file.filename}`, resumeText, analysis },
      { upsert: true, new: true }
    );
    return { analysis: saved.analysis };
  } catch (err) {
    console.error('Resume error:', err.message);
    throw new ApiError(500, 'Analysis failed: ' + err.message);
  }
}

async function getResumeAnalysis(user) {
  return { analysis: await ResumeAnalysis.findOne({ user: user._id }) };
}

// ── Job recommendations ───────────────────────────────────────
async function getJobRecommendations(authUser) {
  try {
    const user = await User.findById(authUser._id);
    const jobs = await jsonChat(prompts.jobRecommendationMessages(user), { maxTokens: 1000 }) || fallbacks.JOB_RECOMMENDATIONS;
    return { jobs: Array.isArray(jobs) ? jobs : [] };
  } catch (err) {
    console.error('Jobs error:', err.message);
    return { jobs: fallbacks.JOB_RECOMMENDATIONS_ERROR };
  }
}

// ── Forum answer suggestion ────────────────────────────────────
async function getForumSuggestion(postId) {
  try {
    const post = await ForumPost.findById(postId);
    if (!post) throw ApiError.notFound('Post not found');

    let suggestion;
    try {
      suggestion = await chat(prompts.forumSuggestionMessages(post), { model: MODELS.default, maxTokens: 300 });
    } catch (apiErr) {
      console.warn('Forum AI fallback triggered:', apiErr.message);
      suggestion = fallbacks.FORUM_SUGGESTION;
    }
    return { suggestion };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(500, 'AI suggestion unavailable');
  }
}

// ── Skill gap ─────────────────────────────────────────────────
async function getSkillGap(authUser, targetRole) {
  let user = authUser;
  try {
    user = await User.findById(authUser._id);
    const result = await jsonChat(prompts.skillGapMessages(user, targetRole), { maxTokens: 800 });
    return { skillGap: result };
  } catch (err) {
    console.error('SkillGap error:', err.message);
    return { skillGap: fallbacks.skillGap(user) };
  }
}

// ── Interview prep ─────────────────────────────────────────────
async function getInterviewQuestions(role, level = 'fresher') {
  try {
    const questions = await jsonChat(prompts.interviewMessages(role, level), { maxTokens: 900 });
    return { questions: Array.isArray(questions) ? questions : [] };
  } catch (err) {
    console.error('InterviewPrep error:', err.message);
    return { questions: fallbacks.interviewQuestions(role) };
  }
}

module.exports = {
  chatReply, analyzeResume, getResumeAnalysis, getJobRecommendations, getForumSuggestion, getSkillGap, getInterviewQuestions,
};
