// A session can be joined from 15 minutes before it starts until it ends.
export const JOIN_WINDOW_MS = 15 * 60 * 1000;

export function canJoinSession(session, now = Date.now()) {
  if (!session?.meetLink) return false;
  const start = new Date(session.scheduledAt).getTime();
  const end = start + (session.duration || 60) * 60 * 1000;
  return now >= start - JOIN_WINDOW_MS && now <= end;
}
