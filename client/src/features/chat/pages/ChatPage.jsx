import { useEffect, useLayoutEffect, useMemo, useState, useRef } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { messagesOptions, roomsQuery } from '../queries';
import { profileQuery } from '../../profile/queries';
import useAuthStore from '../../auth/store';
import useSocketStore from '../socketStore';
import { Send, MessageSquare, Hash, Trash2, Check, CheckCheck, ArrowUpRight, ArrowLeft } from 'lucide-react';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import AvatarImage from '../../../components/ui/AvatarImage';

const senderId = (msg) => String(msg.sender?._id || msg.sender || '');
// "Today", "Yesterday", or the date, for the separator between days
const dayLabel = (d) => (isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'EEEE, d MMMM yyyy'));
const roleLine = (u) => [u?.currentRole, u?.currentCompany].filter(Boolean).join(' · ') || (u?.role ? u.role.charAt(0).toUpperCase() + u.role.slice(1) : '');

export default function ChatPage() {
  const { room: roomParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { socket, joinRoom, leaveRoom, sendMessage, sendTyping, onlineUsers, deleteMessage, markMessagesRead } = useSocketStore();
  const [activeRoom, setActiveRoom] = useState(roomParam || '');
  // On phones (< md), toggle between the conversation list and the open thread
  const [mobileThreadOpen, setMobileThreadOpen] = useState(Boolean(roomParam));
  useEffect(() => {
    if (roomParam && roomParam !== roomRef.current) {
      setActiveRoom(roomParam);
      setMobileThreadOpen(true);
    }
  }, [roomParam]);
  const [input, setInput] = useState('');
  const [typingUsers, setTypingUsers] = useState([]);
  const messagesContainerRef = useRef(null);
  const typingTimer = useRef(null);
  const composerRef = useRef(null);
  const scrollAnchor = useRef(null); // where the view was just before older messages were added
  const roomRef = useRef(activeRoom);
  roomRef.current = activeRoom;

  // The room list: cached, so it is there at once when you come back. New messages move rooms to the top (socketCache.js).
  const roomsQ = useQuery(roomsQuery());
  const myRooms = useMemo(() => roomsQ.data || [], [roomsQ.data]);
  const roomsLoaded = !roomsQ.isPending;
  // Auto-select the first room if none was specified
  useEffect(() => {
    if (!roomRef.current && myRooms.length > 0) setActiveRoom(myRooms[0]._id);
  }, [myRooms]);

  // The open conversation: history is cached per room (shown at once on a revisit, refreshed quietly). New messages
  // arrive through the socket and are appended to this cache; older pages are fetched with the cursor.
  const historyQ = useInfiniteQuery({ ...messagesOptions(activeRoom), enabled: !!activeRoom });
  const loading = !!activeRoom && historyQ.isPending;
  const hasMore = !!historyQ.hasNextPage;
  const loadingOlder = historyQ.isFetchingNextPage;
  const messages = useMemo(() => {
    const seen = new Set();
    // pages[0] is the newest page; show them oldest to newest
    return [...(historyQ.data?.pages || [])].reverse().flatMap(p => p.messages).filter(m => !seen.has(m._id) && seen.add(m._id));
  }, [historyQ.data]);

  // The person on the other end of a private room (for the header, when the room list does not have them yet)
  const otherId = activeRoom.includes('_') ? activeRoom.split('_').find(id => id !== user?._id) : null;
  const otherQ = useQuery({ ...profileQuery(otherId), enabled: !!otherId });
  const activePrivateUser = otherQ.data || null;

  // Join the room (the server only sends its messages to joined rooms) and tell the other side we read it
  useEffect(() => {
    if (!activeRoom) return undefined;
    joinRoom(activeRoom);
    markMessagesRead(activeRoom);
    navigate(`/chat/${activeRoom}`, { replace: true });
    return () => leaveRoom(activeRoom);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoom]);

  // Typing indicators are not cached data: they live only here. A new message while the window is focused counts as read.
  useEffect(() => {
    if (!socket) return undefined;
    const onMsg = () => { if (document.hasFocus()) markMessagesRead(roomRef.current); };
    const onTyping = ({ user: u, isTyping }) => {
      setTypingUsers(prev => isTyping
        ? prev.includes(u.name) ? prev : [...prev, u.name]
        : prev.filter(n => n !== u.name));
    };
    socket.on('new_message', onMsg);
    socket.on('user_typing', onTyping);
    return () => {
      socket.off('new_message', onMsg);
      socket.off('user_typing', onTyping);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  // Keeps the view in the right place when the messages change: at the bottom for new messages, and
  // exactly where it was when older messages were added above (so the page does not jump).
  useLayoutEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    if (scrollAnchor.current) {
      el.scrollTop = el.scrollHeight - scrollAnchor.current.height + scrollAnchor.current.top;
      scrollAnchor.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const loadOlder = () => {
    if (!hasMore || loadingOlder || !activeRoom) return;
    const el = messagesContainerRef.current;
    scrollAnchor.current = el ? { height: el.scrollHeight, top: el.scrollTop } : null;
    historyQ.fetchNextPage();
  };

  const handleSend = (e) => {
    e?.preventDefault();
    if (!input.trim()) return;
    sendMessage({ room: activeRoom, content: input.trim() });
    setInput('');
    if (composerRef.current) composerRef.current.style.height = 'auto';
    sendTyping(activeRoom, false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) handleSend(e);
  };

  const handleTyping = (e) => {
    setInput(e.target.value);
    e.target.style.height = 'auto'; // grow with the text, up to the max height
    e.target.style.height = `${e.target.scrollHeight}px`;
    sendTyping(activeRoom, true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => sendTyping(activeRoom, false), 1500);
  };

  const isOnline = (userId) => onlineUsers.includes(userId?.toString());
  const isDM = activeRoom.includes('_');
  const other = { ...activePrivateUser, ...myRooms.find(r => r._id === activeRoom)?.otherUser };
  const otherOnline = isOnline(other?._id);

  return (
    <div className="h-full w-full p-0 sm:p-4 lg:p-5">
      <div className="flex h-full w-full sm:rounded-3xl bg-white dark:bg-slate-900 sm:border border-slate-200/80 dark:border-slate-800 sm:shadow-[0_2px_12px_-2px_rgba(15,23,42,0.06)] overflow-hidden">
        {/* Rooms sidebar: full-width on mobile when no thread is open; fixed column on md+ */}
        <aside className={`${mobileThreadOpen ? 'hidden md:flex' : 'flex'} w-full md:w-64 lg:w-72 bg-slate-50/70 dark:bg-slate-900/80 md:border-r border-slate-200/80 dark:border-slate-800 flex-col flex-shrink-0`}>
          <div className="px-4 py-3.5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-white text-sm tracking-tight">Messages</h2>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              {onlineUsers.length} online
            </span>
          </div>
          <div className="flex-1 p-2.5 overflow-y-auto space-y-1">
            {!roomsLoaded && [0, 1, 2].map(i => <div key={i} className="skeleton h-14 rounded-2xl mb-1.5" />)}
            {roomsLoaded && myRooms.filter(r => r._id.includes('_')).length === 0 && (
              <div className="text-center py-12 px-4">
                <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">No conversations yet. Message an alumnus from Find Alumni!</p>
              </div>
            )}
            {myRooms.filter(r => r._id.includes('_')).map(room => {
              const otherUser = room.otherUser;
              if (!otherUser) return null;
              const active = activeRoom === room._id;
              const online = isOnline(otherUser._id);
              return (
                <button
                  key={room._id}
                  onClick={() => { setActiveRoom(room._id); setMobileThreadOpen(true); }}
                  className={`w-full text-left px-3 py-3 sm:py-2.5 rounded-2xl transition-all flex items-center gap-3 border ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-primary-200/90 dark:border-primary-500/35 shadow-sm'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="relative flex-shrink-0">
                    <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-slate-700 overflow-hidden flex items-center justify-center ring-1 ring-slate-200/80 dark:ring-slate-700">
                      <AvatarImage src={otherUser?.avatar} name={otherUser?.name} fallbackClassName="text-xs font-bold text-primary-700 dark:text-primary-300" />
                    </div>
                    <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${online ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm truncate ${active ? 'font-bold text-primary-700 dark:text-primary-300' : 'font-semibold text-slate-800 dark:text-slate-200'}`}>
                      {otherUser.name}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                      {roleLine(otherUser) || (online ? 'Online' : 'Offline')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Chat area: full-width on mobile when thread is open; flex-1 on md+ */}
        <div className={`${mobileThreadOpen ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0 bg-slate-50/50 dark:bg-slate-950/40`}>
          {/* Header */}
          {activeRoom ? (
            <div className="border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-5 py-3 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 z-10">
              {isDM ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileThreadOpen(false)}
                      aria-label="Back to messages"
                      className="md:hidden btn-icon -ml-1 text-slate-600 dark:text-slate-300 flex-shrink-0"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div className="relative flex-shrink-0">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-primary-100 dark:bg-primary-500/20 overflow-hidden flex items-center justify-center ring-1 ring-slate-200 dark:ring-slate-700">
                        <AvatarImage src={other?.avatar} name={other?.name} fallbackClassName="text-primary-700 font-bold dark:text-primary-300" />
                      </div>
                      <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${otherOnline ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                        title={otherOnline ? 'Online' : 'Offline'} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-bold text-slate-900 dark:text-white text-sm leading-tight truncate">{other?.name || 'Conversation'}</h2>
                      <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {roleLine(other)}{roleLine(other) && ' · '}
                        <span className={otherOnline ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''}>{otherOnline ? 'Online' : 'Offline'}</span>
                      </p>
                    </div>
                  </div>
                  {other?._id && (
                    <Link to={`/profile/${other._id}`} className="btn-secondary btn-sm rounded-xl flex-shrink-0">
                      <span className="hidden sm:inline">Profile</span> <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileThreadOpen(false)}
                    aria-label="Back to messages"
                    className="md:hidden btn-icon -ml-1 text-slate-600 dark:text-slate-300"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <Hash className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                  <h2 className="font-bold text-slate-900 dark:text-white text-base tracking-tight">{activeRoom}</h2>
                </div>
              )}
            </div>
          ) : (
            <div className="border-b border-slate-200/80 dark:border-slate-800 px-5 py-3.5 flex items-center gap-2 bg-white dark:bg-slate-900 z-10">
              <h2 className="font-bold text-slate-900 dark:text-white text-base tracking-tight">Messages</h2>
            </div>
          )}

          {/* Messages */}
          <div ref={messagesContainerRef} onScroll={(e) => { if (e.currentTarget.scrollTop < 60) loadOlder(); }}
            className="flex-1 overflow-y-auto px-5 py-5">
            {loadingOlder && <p className="text-center text-xs text-slate-400 py-1">Loading older messages…</p>}
            {!activeRoom ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <div className="w-14 h-14 rounded-2xl bg-primary-50 dark:bg-primary-500/10 flex items-center justify-center mb-4">
                  <MessageSquare className="w-7 h-7 text-primary-500 dark:text-primary-300" />
                </div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100">{roomsLoaded && myRooms.length === 0 ? 'No conversations yet' : 'Select a conversation'}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                  {roomsLoaded && myRooms.length === 0
                    ? 'Open an alumnus profile and click Message to start chatting.'
                    : 'Pick someone from the list to read and send messages.'}
                </p>
              </div>
            ) : loading ? (
              <div className="space-y-3">
                <div className="skeleton h-10 w-2/3 rounded-2xl" />
                <div className="skeleton h-10 w-1/2 rounded-2xl ml-auto" />
                <div className="skeleton h-10 w-3/5 rounded-2xl" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <MessageSquare className="w-10 h-10 mb-3 opacity-30" />
                <p className="text-sm">No messages yet. Say hello!</p>
              </div>
            ) : messages.map((msg, i) => {
              const isMine = senderId(msg) === String(user?._id);
              const prev = messages[i - 1];
              const date = new Date(msg.createdAt);
              const newDay = !prev || !isSameDay(new Date(prev.createdAt), date);
              const first = newDay || senderId(prev) !== senderId(msg);
              return (
                <div key={msg._id}>
                  {newDay && (
                    <div className="flex items-center gap-3 my-5" role="separator">
                      <span className="flex-1 h-px bg-slate-200/80 dark:bg-slate-800" />
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-3 py-0.5 rounded-full border border-slate-200/70 dark:border-slate-800">{dayLabel(date)}</span>
                      <span className="flex-1 h-px bg-slate-200/80 dark:bg-slate-800" />
                    </div>
                  )}
                  <div className={`flex items-end gap-2.5 ${first && i > 0 && !newDay ? 'mt-3.5' : 'mt-1'} ${isMine ? 'flex-row-reverse' : ''}`}>
                    {!isMine && (
                      <div className={`w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 ring-1 ring-slate-200 dark:ring-slate-700 dark:bg-primary-500/20 ${first ? 'visible' : 'invisible'}`}>
                        <AvatarImage src={msg.sender?.avatar} name={msg.sender?.name} fallbackClassName="text-primary-700 text-xs font-bold dark:text-primary-300" />
                      </div>
                    )}
                    <div className={`max-w-xs lg:max-w-md group ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                      {first && !isMine && (
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 ml-1">{msg.sender?.name}</span>
                      )}
                      <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap ${
                        isMine
                          ? 'bg-primary-600 text-white rounded-br-md shadow-sm'
                          : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-md shadow-sm'
                      } ${msg.isDeleted ? 'opacity-50 italic' : ''}`}>
                        {msg.content}
                      </div>
                      <div className={`flex items-center gap-1.5 mt-1 mx-1 ${isMine ? 'flex-row-reverse' : ''}`}>
                        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">{format(date, 'h:mm a')}</span>
                        {isMine && !msg.isDeleted && (msg.readBy?.length > 0
                          ? <CheckCheck className="w-3.5 h-3.5 text-primary-500 dark:text-primary-400" aria-label="Read" />
                          : <Check className="w-3.5 h-3.5 text-slate-400" aria-label="Sent" />)}
                        {isMine && !msg.isDeleted && (
                          <button onClick={() => deleteMessage(activeRoom, msg._id)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-rose-400 hover:text-rose-600 transition-opacity dark:hover:text-rose-300" title="Delete message">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {typingUsers.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-slate-400 pl-9 mt-2">
                <div className="flex gap-0.5">
                  {[0, 1, 2].map(i => (
                    <span key={i} className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
                {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing…
              </div>
            )}
          </div>

          {/* Input Composer */}
          {activeRoom && (
            <div className="border-t border-slate-200/80 dark:border-slate-800 p-4 bg-white dark:bg-slate-900 z-10">
              <form onSubmit={handleSend}
                className="flex items-end gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 p-2 focus-within:bg-white dark:focus-within:bg-slate-800 focus-within:ring-2 focus-within:ring-primary-500/30 focus-within:border-primary-400 transition-all">
                <textarea
                  rows={1}
                  ref={composerRef}
                  className="flex-1 resize-none bg-transparent px-2.5 py-1.5 text-sm max-h-32 outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
                  placeholder={`Message ${other?.name || '...'}`}
                  value={input}
                  onChange={handleTyping}
                  onKeyDown={handleKeyDown}
                  maxLength={2000}
                  aria-label="Message"
                />
                <button type="submit" disabled={!input.trim()} aria-label="Send message" title="Send (Enter)"
                  className="w-9 h-9 flex items-center justify-center bg-primary-600 text-white rounded-xl hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm flex-shrink-0">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
