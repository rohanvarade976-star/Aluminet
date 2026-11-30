import { notificationApi } from './api';
import { qk } from '../../lib/queryKeys';

export const notificationsListArgs = () => [
  qk.notifications.list({}),
  async (page) => {
    const { data } = await notificationApi.getAll({ page, limit: 20 });
    return { items: data.notifications || [], total: data.total, pages: data.pages };
  },
];

// The bell: the unread number, and the five latest for its dropdown
export const unreadCountQuery = () => ({
  queryKey: qk.notifications.unread(),
  queryFn: () => notificationApi.unreadCount().then(r => r.data.unreadCount || 0),
});
export const recentNotificationsQuery = () => ({
  queryKey: qk.notifications.recent(),
  queryFn: () => notificationApi.getAll({ limit: 5 }).then(r => r.data.notifications || []),
});
