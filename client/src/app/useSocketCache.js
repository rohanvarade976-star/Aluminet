import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import useSocketStore from '../features/chat/socketStore';
import useAuthStore from '../features/auth/store';
import { applyNewNotification } from '../features/notifications/socketCache';
import { applyMessageDeleted, applyMessagesRead, applyNewMessage } from '../features/chat/socketCache';

// The one place where socket events go into the query cache. Mounted once by the layout.
// A new notification updates the unread number and the lists; a chat message is appended to its room's cached
// history and moves that room to the top of the room list. Nothing is refetched per event.
export default function useSocketCache() {
  const queryClient = useQueryClient();
  const socket = useSocketStore((s) => s.socket);
  const myId = useAuthStore((s) => s.user?._id);

  useEffect(() => {
    if (!socket) return undefined;
    const onNotification = (n) => applyNewNotification(queryClient, n);
    const onMessage = (m) => applyNewMessage(queryClient, m);
    const onDeleted = (e) => applyMessageDeleted(queryClient, e);
    const onRead = (e) => applyMessagesRead(queryClient, e, myId);
    socket.on('new_notification', onNotification);
    socket.on('new_message', onMessage);
    socket.on('message_deleted', onDeleted);
    socket.on('messages_read', onRead);
    return () => {
      socket.off('new_notification', onNotification);
      socket.off('new_message', onMessage);
      socket.off('message_deleted', onDeleted);
      socket.off('messages_read', onRead);
    };
  }, [socket, queryClient, myId]);
}
