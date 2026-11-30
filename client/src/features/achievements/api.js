import api from '../../lib/axios';

export const achievementApi = {
  getUserAchievements: (userId) => api.get(`/achievements/${userId}`),
  getLeaderboard: () => api.get('/achievements/leaderboard'),
};
