import { adminApi } from './api';
import { qk } from '../../lib/queryKeys';

export const adminStatsQuery = () => ({
  queryKey: qk.admin.stats(),
  queryFn: () => adminApi.getStats().then(r => r.data),
});
export const fraudLogsQuery = () => ({
  queryKey: qk.admin.fraud(),
  queryFn: () => adminApi.getFraudLogs().then(r => r.data.logs || []),
});
// Paginated users list for admin dashboard & dedicated Users page (filterable by role and search)
export const adminUsersArgs = (filters = {}) => [
  qk.admin.users(filters),
  async (page) => {
    const { data } = await adminApi.getUsers({ page, limit: 12, ...filters });
    return { items: data.users || [], total: data.total, pages: data.pages };
  },
];
