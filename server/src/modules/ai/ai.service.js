/**
 * AI features: chatbot, resume analysis, job recommendations, forum answer suggestions,
 * skill gap and interview questions. Prompts are in ai.prompts.js, reading and checking model replies is in
 * ai.parse.js, and the Groq calls are in groq.client.js.
 * Rule errors are thrown as ApiError; the controller just passes them on.
 *
 * When the model cannot answer (the request failed or the reply is unreadable) these functions never invent an
 * answer. They throw a 503 with a clear message, except job recommendations, which fall back to real jobs from our
 * own board (see getJobRecommendations).
 */
const fs = require('fs');
const pdfParse = require('pdf-parse');
const ResumeAnalysis = require('./ai.model');
const { chat, jsonChat, aiErrorMessage, MODELS } = require('./groq.client');
const parse = require('./ai.parse');
const { MESSAGES, userMessage } = require('./ai.errors');
const prompts = require('./ai.prompts');
const User = require('../users/users.model');
const ForumPost = require('../forum/forum.model');
const { recommendedJobsFor } = require('../jobs/jobs.recommend');
const ApiError = require('../../utils/ApiError');

// Token budgets. gpt-oss spends some tokens thinking before it answers, so these leave generous room: a reply that
// still hits the limit is reported as unreadable (groq.client.js), never used.
const MAX_TOKENS = { chat: 600, resume: 1500, jobs: 1500, forum: 500, skillGap: 1200, interview: 1500 };
const UNREADABLE = MESSAGES.unreadable;

// Ask the model for JSON of a given shape. Throws a 503 if the request fails or the reply is not usable.
async function askJson(messages, options, label) {
  let result;
  try {
    result = await jsonChat(messages, options);
  } catch (err) {
    console.warn(`${label}: AI request failed:`, aiErrorMessage(err));
    throw new ApiError(503, userMessage(err)); // busy (429), too slow, cut off, or unavailable
  }
  if (result === null || result === undefined) throw new ApiError(503, UNREADABLE);
  return result;
}

// Same for plain text
async function askText(messages, options, label) {
  try {
    const text = await chat(messages, options);
    if (!text) throw new ApiError(503, UNREADABLE);
    return text;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.warn(`${label}: AI request failed:`, aiErrorMessage(err));
    throw new ApiError(503, userMessage(err));
  }
}

// ── Chatbot ────────────────────────────────────────────────────
async function chatReply(user, { message, history = [] }) {
  const reply = await askText(prompts.chatMessages(user, history, message), { model: MODELS.default, maxTokens: MAX_TOKENS.chat }, 'Chat');
  return { reply };
}

// ── Resume analyzer ───────────────────────────────────────────
async function analyzeResume(user, file) {
  if (!file) throw ApiError.badRequest('No file uploaded');
  let resumeText = '';
  try {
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
    if (!resumeText.trim()) throw ApiError.badRequest('We could not read any text from that file. Upload a text-based PDF or a TXT file.');

    const analysis = await askJson(
      prompts.resumeMessages(resumeText),
      { maxTokens: MAX_TOKENS.resume, validate: parse.asResumeAnalysis },
      'Resume',
    );

    const saved = await ResumeAnalysis.findOneAndUpdate(
      { user: user._id },
      { user: user._id, resumeUrl: `private/${file.filename}`, resumeText, analysis },
      { upsert: true, new: true }
    );
    return { analysis: saved.analysis };
  } finally {
    try { fs.unlinkSync(file.path); } catch { /* already gone */ }
  }
}

async function getResumeAnalysis(user) {
  const saved = await ResumeAnalysis.findOne({ user: user._id });
  return { analysis: saved?.analysis || null };
}

// ── Job recommendations ───────────────────────────────────────
// { source: 'ai', jobs }                     the model's suggestions
// { source: 'board', unavailable: true,      the model could not answer: real open jobs from our own board that share
//   jobs: [], boardJobs }                    the student's skills (possibly none), so the page still has something true to show
async function getJobRecommendations(authUser) {
  const user = await User.findById(authUser._id);
  try {
    const jobs = await jsonChat(prompts.jobRecommendationMessages(user), { maxTokens: MAX_TOKENS.jobs, validate: parse.asJobRecs });
    if (jobs) return { source: 'ai', unavailable: false, jobs, boardJobs: [] };
    console.warn('Jobs: the AI reply was not usable, showing board jobs');
  } catch (err) {
    console.warn('Jobs: AI request failed:', aiErrorMessage(err));
  }
  return { source: 'board', unavailable: true, jobs: [], boardJobs: await recommendedJobsFor(user, { limit: 6 }) };
}

// ── Forum answer suggestion ────────────────────────────────────
async function getForumSuggestion(postId) {
  const post = await ForumPost.findById(postId);
  if (!post) throw ApiError.notFound('Post not found');
  const suggestion = await askText(prompts.forumSuggestionMessages(post), { model: MODELS.default, maxTokens: MAX_TOKENS.forum }, 'Forum');
  return { suggestion };
}

// ── Skill gap ─────────────────────────────────────────────────
async function getSkillGap(authUser, targetRole) {
  const user = await User.findById(authUser._id);
  const skillGap = await askJson(prompts.skillGapMessages(user, targetRole), { maxTokens: MAX_TOKENS.skillGap, validate: parse.asSkillGap }, 'SkillGap');
  return { skillGap };
}

// ── Interview prep ─────────────────────────────────────────────
async function getInterviewQuestions(role, level = 'fresher') {
  const questions = await askJson(prompts.interviewMessages(role, level), { maxTokens: MAX_TOKENS.interview, validate: parse.asInterviewQuestions }, 'InterviewPrep');
  return { questions };
}

module.exports = {
  chatReply, analyzeResume, getResumeAnalysis, getJobRecommendations, getForumSuggestion, getSkillGap, getInterviewQuestions,
};
