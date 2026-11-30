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
// "Recent users" table on the admin dashboard (8 at a time)
export const adminUsersArgs = () => [
  qk.admin.users(),
  async (page) => {
    const { data } = await adminApi.getUsers({ page, limit: 8 });
    return { items: data.users || [], total: data.total, pages: data.pages };
  },
];
