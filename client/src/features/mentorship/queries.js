import { mentorApi } from './api';
import { qk } from '../../lib/queryKeys';

export const sessionsListArgs = () => [
  qk.sessions.list({ limit: 50 }),
  async (page) => {
    const { data } = await mentorApi.getSessions({ page, limit: 50 });
    return { items: data.sessions || [], total: data.total, pages: data.pages };
  },
];

// Alumni dashboard: its numbers come from the loaded sessions
export const sessionsForDashboardQuery = () => ({
  queryKey: qk.sessions.list({ view: 'dashboard', limit: 50 }),
  queryFn: () => mentorApi.getSessions({ limit: 50 }).then(r => r.data.sessions || []),
});

// Find alumni, "AI Matches" tab (60% and above)
export const matchesQuery = () => ({
  queryKey: qk.mentors.matches(),
  queryFn: () => mentorApi.getMatches().then(r => (r.data.matches || []).filter(m => m.matchScore >= 60)),
});

// Find alumni, "All" tab
export const mentorsListArgs = () => [
  qk.mentors.list({}),
  async (page) => {
    const { data } = await mentorApi.getAll({ page, limit: 12 });
    return { items: data.mentors || [], total: data.total, pages: data.pages };
  },
];
