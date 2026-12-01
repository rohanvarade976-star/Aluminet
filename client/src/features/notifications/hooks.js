import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationApi } from './api';
import { qk } from '../../lib/queryKeys';
import { unreadCountQuery } from './queries';

// The unread number shown by the bell and the notifications page: one cached value, kept right by the
// mutations below (instantly) and by the socket (see socketCache.js).
export function useUnreadCount() {
  return useQuery(unreadCountQuery()).data ?? 0;
}

// Change notifications in every cached place they appear: the full list (all its loaded pages) and the bell's five.
export function patchNotifications(queryClient, fn) {
  queryClient.setQueriesData({ queryKey: [...qk.notifications.all(), 'list'] }, (data) => data && ({
    ...data,
    pages: data.pages.map((p) => ({ ...p, items: fn(p.items) })),
  }));
  queryClient.setQueryData(qk.notifications.recent(), (items) => items && fn(items));
}

// Mark one as read. Optimistic: the dot and the number change at once, and are put back if the server refuses.
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => notificationApi.markRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: qk.notifications.all() });
      const previous = queryClient.getQueriesData({ queryKey: qk.notifications.all() });
      const wasUnread = (queryClient.getQueryData(qk.notifications.recent()) || [])
        .some((n) => n._id === id && !n.isRead)
        || queryClient.getQueriesData({ queryKey: [...qk.notifications.all(), 'list'] })
          .some(([, d]) => d?.pages?.some((p) => p.items.some((n) => n._id === id && !n.isRead)));
      patchNotifications(queryClient, (items) => items.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      if (wasUnread) queryClient.setQueryData(qk.notifications.unread(), (n) => Math.max(0, (n ?? 0) - 1));
      return { previous };
    },
    onError: (_e, _id, ctx) => ctx?.previous?.forEach(([key, data]) => queryClient.setQueryData(key, data)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: qk.notifications.all() }),
  });
}

// Mark everything as read (optimistic, same idea)
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: qk.notifications.all() });
      const previous = queryClient.getQueriesData({ queryKey: qk.notifications.all() });
      patchNotifications(queryClient, (items) => items.map((n) => ({ ...n, isRead: true })));
      queryClient.setQueryData(qk.notifications.unread(), 0);
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous?.forEach(([key, data]) => queryClient.setQueryData(key, data)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: qk.notifications.all() }),
  });
}

// Delete one (not optimistic: it is removed once the server confirms)
export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => notificationApi.delete(id),
    onSuccess: (_res, id) => {
      patchNotifications(queryClient, (items) => items.filter((n) => n._id !== id));
      queryClient.invalidateQueries({ queryKey: qk.notifications.all() }); // total and unread number
    },
  });
}
