// Session timing and formatting helpers.
// A session enters its live join window 15 minutes before start until it ends.
export const JOIN_WINDOW_MS = 15 * 60 * 1000;

export function canJoinSession(session, now = Date.now()) {
  if (!session || session.status !== 'confirmed' || !session.meetLink || !session.scheduledAt) {
    return false;
  }
  const start = new Date(session.scheduledAt).getTime();
  if (Number.isNaN(start)) return false;
  const end = start + (session.duration || 60) * 60 * 1000;
  return now >= start - JOIN_WINDOW_MS && now <= end;
}

export function hasConfirmedLink(session) {
  return Boolean(session && session.status === 'confirmed' && session.meetLink);
}

// Formats a Date or ISO string into local YYYY-MM-DDTHH:mm for <input type="datetime-local">
export function toLocalDateTimeInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getDmRoomId(userIdA, userIdB) {
  if (!userIdA || !userIdB) return '';
  return [String(userIdA), String(userIdB)].sort().join('_');
}
