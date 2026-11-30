const router = require('express').Router();
const { protect } = require('../../middleware/auth.middleware');
const { fraudDetect, fraudDetectCostly } = require('../../middleware/fraud.middleware');
const { aiLimit } = require('../../middleware/aiLimit.middleware');
const validate = require('../../middleware/validate');
const { chatRules, skillGapRules, interviewRules, postIdParam } = require('./ai.validator');
const { resumeUpload } = require('./ai.upload');
const ai = require('./ai.controller');

router.post('/chat', protect, aiLimit, fraudDetect, chatRules, validate, ai.chat);
router.post('/resume/analyze', protect, aiLimit, fraudDetect, resumeUpload, ai.analyzeResume);
router.get('/resume', protect, ai.getResumeAnalysis);
router.get('/jobs', protect, aiLimit, fraudDetectCostly, ai.getJobRecommendations);
router.get('/forum/:postId/suggest', protect, aiLimit, fraudDetectCostly, postIdParam, validate, ai.getForumSuggestion);
router.get('/skill-gap', protect, aiLimit, fraudDetectCostly, skillGapRules, validate, ai.getSkillGap);
router.get('/interview-questions', protect, aiLimit, fraudDetectCostly, interviewRules, validate, ai.getInterviewQuestions);

module.exports = router;
