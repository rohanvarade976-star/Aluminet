import { create } from 'zustand';
import { io } from 'socket.io-client';
import useAuthStore from '../auth/store';
import { refreshAccessToken } from '../../lib/tokenRefresh';

// Connection status shown in the sidebar:
//   connecting    first connection attempt
//   live          connected
//   reconnecting  connection lost, socket.io is retrying (or one token refresh is in progress)
//   offline       gave up (retries used up, or authentication failed even after a refresh)
const MAX_RECONNECT_ATTEMPTS = 8;

// The server answers every failed handshake with "Authentication error" or "User not found"
const isAuthError = (err) => /authentication|user not found|jwt|token/i.test(err?.message || '');

// Chat rooms the user joined, so they can be joined again after a reconnect (the server forgets them)
const joinedRooms = new Set();
// True once we have already tried a token refresh for the current failure. Reset by a successful
// connect, so one expired token costs one refresh and a broken one can never loop.
let authRefreshTried = false;

const useSocketStore = create((set, get) => ({
  socket: null,
  onlineUsers: [],
  connected: false,
  status: 'offline',

  // Creates the one socket for this login. Calling it again never makes a second socket:
  // the existing one reads the newest token from the auth store on every (re)connection attempt,
  // and is only restarted here if it had given up.
  connect: (token) => {
    const existing = get().socket;
    if (existing) {
      if (get().status === 'offline') {
        authRefreshTried = false;
        set({ status: 'connecting' });
        existing.connect();
      }
      return;
    }

    const SOCKET_URL = import.meta.env.VITE_SOCKET_URL
      || import.meta.env.VITE_API_URL?.replace('/api', '')
      || '/';
    const socket = io(SOCKET_URL, {
      auth: (cb) => cb({ token: useAuthStore.getState().accessToken || token }),
      transports: ['websocket'],
      reconnectionAttempts: MAX_RECONNECT_ATTEMPTS,
    });
    const isCurrent = () => get().socket === socket; // ignore events from a socket that was replaced
    const giveUp = () => { if (isCurrent()) { socket.disconnect(); set({ connected: false, status: 'offline' }); } };

    socket.on('connect', () => {
      authRefreshTried = false;
      set({ connected: true, status: 'live' });
      joinedRooms.forEach((room) => socket.emit('join_room', room));
    });

    socket.on('disconnect', (reason) => {
      if (!isCurrent()) return;
      set({ connected: false });
      if (reason === 'io client disconnect') return; // we closed it on purpose
      set({ status: 'reconnecting' });
      if (reason === 'io server disconnect') socket.connect(); // the server dropped us; socket.io won't retry by itself
    });

    socket.on('connect_error', (err) => {
      if (!isCurrent()) return;
      set({ connected: false, status: 'reconnecting' });
      if (!isAuthError(err)) return; // network problem: socket.io retries with backoff, then reconnect_failed
      // Rejected token: refresh it once, then reconnect (the auth callback picks up the new token)
      if (authRefreshTried) return giveUp();
      authRefreshTried = true;
      refreshAccessToken()
        .then(() => { if (isCurrent()) socket.connect(); })
        .catch(giveUp);
    });

    socket.io.on('reconnect_attempt', () => { if (isCurrent()) set({ status: 'reconnecting' }); });
    socket.io.on('reconnect_failed', giveUp);

    socket.on('online_users', (users) => set({ onlineUsers: users }));
    authRefreshTried = false;
    set({ socket, status: 'connecting' });
  },

  disconnect: () => {
    const socket = get().socket;
    set({ socket: null, connected: false, status: 'offline', onlineUsers: [] }); // first, so isCurrent() is false
    socket?.disconnect();
    joinedRooms.clear();
  },

  joinRoom: (room) => { joinedRooms.add(room); get().socket?.emit('join_room', room); },
  leaveRoom: (room) => { joinedRooms.delete(room); get().socket?.emit('leave_room', room); },
  sendMessage: (payload) => get().socket?.emit('send_message', payload),
  deleteMessage: (room, messageId) => get().socket?.emit('delete_message', { room, messageId }),
  markMessagesRead: (room) => get().socket?.emit('mark_messages_read', { room }),
  sendTyping: (room, isTyping) => get().socket?.emit('typing', { room, isTyping }),
}));

// Coming back online after the socket gave up: try again
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    const { socket, status, connect } = useSocketStore.getState();
    if (socket && status === 'offline') connect();
  });
}

export default useSocketStore;
