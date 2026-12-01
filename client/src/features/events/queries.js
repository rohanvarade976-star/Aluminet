import { eventApi } from './api';
import { qk } from '../../lib/queryKeys';

export const eventsListArgs = (filters = {}) => [
  qk.events.list(filters),
  async (page) => {
    const { data } = await eventApi.getAll({ ...filters, page, limit: 20 });
    return { items: data.events || [], total: data.total, pages: data.pages };
  },
];

// The few upcoming events on the dashboards (a plain query, not the paged list)
export const upcomingEventsQuery = (limit) => ({
  queryKey: qk.events.list({ view: 'dashboard', limit }),
  queryFn: () => eventApi.getAll({ upcoming: true, limit }).then(r => r.data.events || []),
});
