import { qk } from '../../lib/queryKeys';

// Chat history is cached as an infinite query: pages[0] is the newest page, and each page lists its messages
// oldest first. These functions apply socket events to that cache, so nothing is refetched.
const MESSAGES = [...qk.chat.all(), 'messages'];

// Change the messages of one cached room (or, with room = undefined, of every cached room)
function patchMessages(queryClient, room, fn) {
  const key = room ? qk.chat.messages(room) : MESSAGES;
  queryClient.setQueriesData({ queryKey: key }, (data) => data && ({
    ...data,
    pages: data.pages.map((p, i) => ({ ...p, messages: fn(p.messages, i) })),
  }));
}

// A message arrived: append it to that room's history (if cached) and move the room to the top of the room list
export function applyNewMessage(queryClient, msg) {
  if (!msg?.room) return;
  patchMessages(queryClient, msg.room, (messages, pageIndex) => (
    pageIndex === 0 && !messages.some((m) => m._id === msg._id) ? [...messages, msg] : messages
  ));

  const rooms = queryClient.getQueryData(qk.chat.rooms());
  if (!rooms) return;
  const known = rooms.find((r) => r._id === msg.room);
  if (!known) { // a conversation we have not listed yet: fetch the list again
    queryClient.invalidateQueries({ queryKey: qk.chat.rooms() });
    return;
  }
  const updated = { ...known, lastMessage: msg.content, lastAt: msg.createdAt };
  queryClient.setQueryData(qk.chat.rooms(), [updated, ...rooms.filter((r) => r._id !== msg.room)]);
}

// A message was deleted: its text is replaced in every cached room (the event carries no room)
export function applyMessageDeleted(queryClient, { messageId, content }) {
  patchMessages(queryClient, undefined, (messages) => messages.map((m) => (
    m._id === messageId ? { ...m, isDeleted: true, content } : m
  )));
}

// Someone read the room: mark our messages in it as read by them
export function applyMessagesRead(queryClient, { room, readerId }, myId) {
  patchMessages(queryClient, room, (messages) => messages.map((m) => (
    m.sender?._id === myId && !m.readBy?.includes(readerId)
      ? { ...m, readBy: [...(m.readBy || []), readerId] }
      : m
  )));
}
