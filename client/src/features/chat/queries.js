import { chatApi } from './api';
import { qk } from '../../lib/queryKeys';

// A room's history, newest page first; "older" pages are fetched with the cursor (the id of the oldest message shown)
export const messagesOptions = (room) => ({
  queryKey: qk.chat.messages(room),
  queryFn: ({ pageParam }) => chatApi.getMessages(room, pageParam ? { before: pageParam } : undefined).then(r => ({
    messages: r.data.messages || [], hasMore: !!r.data.hasMore, nextBefore: r.data.nextBefore || null,
  })),
  initialPageParam: undefined,
  getNextPageParam: (last) => (last.hasMore && last.nextBefore ? last.nextBefore : undefined),
});

export const roomsQuery = () => ({
  queryKey: qk.chat.rooms(),
  queryFn: () => chatApi.getRooms().then(r => r.data.rooms || []),
});
