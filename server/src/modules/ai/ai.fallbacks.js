/**
 * What the AI features answer when the model cannot (no API key, request failed, unparseable reply),
 * so the pages still work in an offline demo.
 */

const CHAT_REPLY = "I'm currently running in offline demo mode since the AI API key isn't configured! However, you can find a mentor by clicking 'Find Mentors' in the left sidebar, browsing our alumni, and booking a session.";

const RESUME_ANALYSIS = {
  overallScore: 70, atsScore: 65,
  summary: 'Resume analyzed. See suggestions below for improvements.',
  strengths: ['Clear contact information', 'Good education section'],
  weaknesses: ['Missing quantified achievements', 'Skills section needs expansion'],
  suggestions: ['Add metrics to achievements (e.g. "improved performance by 30%")', 'Include a professional summary', 'Add relevant projects section'],
  missingSkills: ['Cloud platforms', 'System design', 'CI/CD'],
  recommendedRoles: ['Software Engineer', 'Full Stack Developer', 'Backend Engineer'],
  keywordsFound: [], keywordsMissing: ['agile', 'docker', 'api'],
};

// Used when the model answers but its reply cannot be parsed
const JOB_RECOMMENDATIONS = [
  { title: 'Software Engineer', match: 88, skills: ['JavaScript', 'React', 'Node.js'], avgSalary: '₹8-15 LPA', companies: ['Google', 'Microsoft', 'Flipkart'], description: 'Build scalable web apps', growth: 'High', difficulty: 'Medium' },
  { title: 'Full Stack Developer', match: 84, skills: ['React', 'Node.js', 'MongoDB'], avgSalary: '₹6-12 LPA', companies: ['Infosys', 'TCS', 'Wipro'], description: 'End-to-end web development', growth: 'High', difficulty: 'Medium' },
  { title: 'Backend Engineer', match: 79, skills: ['Python', 'Go', 'Databases'], avgSalary: '₹7-14 LPA', companies: ['Amazon', 'Swiggy', 'Zepto'], description: 'API and server development', growth: 'High', difficulty: 'Hard' },
  { title: 'DevOps Engineer', match: 72, skills: ['Docker', 'AWS', 'CI/CD'], avgSalary: '₹8-16 LPA', companies: ['Netflix', 'Adobe', 'Oracle'], description: 'Infrastructure and automation', growth: 'Very High', difficulty: 'Hard' },
  { title: 'Data Scientist', match: 68, skills: ['Python', 'ML', 'SQL'], avgSalary: '₹8-18 LPA', companies: ['Razorpay', 'PhonePe', 'Meesho'], description: 'ML and data analytics', growth: 'Very High', difficulty: 'Hard' },
  { title: 'Product Manager', match: 61, skills: ['Agile', 'Analytics', 'Leadership'], avgSalary: '₹10-20 LPA', companies: ['CRED', 'Groww', 'Zerodha'], description: 'Product strategy and roadmap', growth: 'High', difficulty: 'Medium' },
];

// Used when the request itself failed
const JOB_RECOMMENDATIONS_ERROR = [
  { title: 'Software Engineer', match: 80, skills: ['Programming'], avgSalary: '₹5-10 LPA', companies: [], description: 'Fallback recommendation', growth: 'High', difficulty: 'Medium' },
];

const FORUM_SUGGESTION = "Here is a quick fallback suggestion: Reach out to alumni in this field directly via the 'Find Mentors' tab. They can provide specific, actionable advice based on their own experiences!";

const skillGap = (user) => ({
  missingSkills: [{ skill: 'System Design', priority: 'High', learningTime: '4 weeks', resources: ['YouTube'] }],
  existingSkills: user.skills || [], readinessScore: 60, roadmap: ['Build projects', 'Practice interviews'], timeToReady: '2 months',
});

const interviewQuestions = (role) => [
  { question: 'Tell me about yourself', type: 'behavioral', tips: 'Keep it professional', difficulty: 'Easy' },
  { question: `Why do you want to work as a ${role}?`, type: 'behavioral', tips: 'Show passion', difficulty: 'Easy' },
];

module.exports = {
  CHAT_REPLY, RESUME_ANALYSIS, JOB_RECOMMENDATIONS, JOB_RECOMMENDATIONS_ERROR, FORUM_SUGGESTION, skillGap, interviewQuestions,
};
