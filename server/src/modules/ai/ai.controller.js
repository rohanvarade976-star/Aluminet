// Thin HTTP layer: read the request, call the service, send the response.
const asyncHandler = require('../../utils/asyncHandler');
const ai = require('./ai.service');

exports.chat = asyncHandler(async (req, res) => {
  res.json(await ai.chatReply(req.user, req.body));
});

exports.analyzeResume = asyncHandler(async (req, res) => {
  res.json(await ai.analyzeResume(req.user, req.file));
});

exports.getResumeAnalysis = asyncHandler(async (req, res) => {
  res.json(await ai.getResumeAnalysis(req.user));
});

exports.getJobRecommendations = asyncHandler(async (req, res) => {
  res.json(await ai.getJobRecommendations(req.user));
});

exports.getForumSuggestion = asyncHandler(async (req, res) => {
  res.json(await ai.getForumSuggestion(req.params.postId));
});

exports.getSkillGap = asyncHandler(async (req, res) => {
  res.json(await ai.getSkillGap(req.user, req.query.targetRole));
});

exports.getInterviewQuestions = asyncHandler(async (req, res) => {
  res.json(await ai.getInterviewQuestions(req.query.role, req.query.level));
});
