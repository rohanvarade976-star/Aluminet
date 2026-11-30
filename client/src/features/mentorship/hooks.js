import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mentorApi } from './api';
import { qk } from '../../lib/queryKeys';

// Anything that changes a session (confirm, decline, cancel, complete, rate) also changes the lists of sessions
// and the dashboards' numbers (upcoming / completed sessions, next session), so all of those refetch.
export function useRefreshSessions() {
  const queryClient = useQueryClient();
  return () => Promise.all([
    queryClient.invalidateQueries({ queryKey: qk.sessions.all() }),
    queryClient.invalidateQueries({ queryKey: qk.me.summary() }),
  ]);
}

// updateSession.mutate({ id, patch: { status: 'cancelled' } }, { onSuccess, onError })
export function useUpdateSession() {
  const refresh = useRefreshSessions();
  return useMutation({
    mutationFn: ({ id, patch }) => mentorApi.updateSession(id, patch).then(r => r.data),
    onSuccess: refresh,
  });
}

// bookSession.mutate({ mentorId, title, ... })
export function useBookSession() {
  const refresh = useRefreshSessions();
  return useMutation({
    mutationFn: (payload) => mentorApi.bookSession(payload).then(r => r.data),
    onSuccess: refresh,
  });
}
