import api from '../../lib/axios';

export const aiApi = {
  chat: (message, history) => api.post('/ai/chat', { message, history }),
  analyzeResume: (fd) => api.post('/ai/resume/analyze', fd),
  getResumeAnalysis: () => api.get('/ai/resume'),
  getJobRecs: () => api.get('/ai/jobs'),
  getForumSuggestion: (postId) => api.get(`/ai/forum/${postId}/suggest`),
  getSkillGap: (targetRole) => api.get('/ai/skill-gap', { params: { targetRole } }),
  getInterviewQuestions: (role, level) => api.get('/ai/interview-questions', { params: { role, level } }),
};
