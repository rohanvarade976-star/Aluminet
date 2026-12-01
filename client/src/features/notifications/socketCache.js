import { qk } from '../../lib/queryKeys';

// A notification arrived over the socket: put it in the cache instead of refetching.
//   - the unread number goes up by one
//   - it appears first in the bell's five, and first in the full list (if that list is loaded)
export function applyNewNotification(queryClient, notification) {
  if (!notification?._id) return;
  queryClient.setQueryData(qk.notifications.unread(), (n) => (n ?? 0) + 1);

  queryClient.setQueryData(qk.notifications.recent(), (items) => (
    items && !items.some((n) => n._id === notification._id) ? [notification, ...items].slice(0, 5) : items
  ));

  queryClient.setQueriesData({ queryKey: [...qk.notifications.all(), 'list'] }, (data) => {
    if (!data || data.pages.some((p) => p.items.some((n) => n._id === notification._id))) return data;
    const [first, ...rest] = data.pages;
    return { ...data, pages: [{ ...first, items: [notification, ...first.items], total: (first.total ?? 0) + 1 }, ...rest] };
  });
}
