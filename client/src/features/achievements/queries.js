import { achievementApi } from './api';
import { qk } from '../../lib/queryKeys';

export const leaderboardQuery = () => ({
  queryKey: qk.achievements.leaderboard(),
  queryFn: () => achievementApi.getLeaderboard().then(r => r.data),
});
export const myAchievementsQuery = (userId) => ({
  queryKey: qk.achievements.mine(userId),
  queryFn: () => achievementApi.getUserAchievements(userId).then(r => r.data),
});
