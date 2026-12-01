import { useEffect, useLayoutEffect, useMemo, useState, useRef } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { messagesOptions, roomsQuery } from '../queries';
import { profileQuery } from '../../profile/queries';
import useAuthStore from '../../auth/store';
import useSocketStore from '../socketStore';
import { Send, Search, MessageSquare, Hash, Trash2, Check, CheckCheck } from 'lucide-react';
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
    <div className="flex h-full w-full">
      {/* Rooms sidebar */}
      <div className="w-56 bg-white/80 dark:bg-white/5 backdrop-blur-md border-r border-slate-200 dark:border-white/10 flex flex-col flex-shrink-0 transition-colors">
        {/* Direct Messages */}
        <div className="p-4 border-b border-slate-200 dark:border-white/10">
          <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Direct Messages</h2>
        </div>
        <div className="flex-1 p-2 overflow-y-auto">
          {!roomsLoaded && [0, 1, 2].map(i => <div key={i} className="skeleton h-11 rounded-lg mb-1" />)}
          {myRooms.filter(r => r._id.includes('_')).map(room => {
            const otherUser = room.otherUser;
            if (!otherUser) return null;
            return (
              <button key={room._id} onClick={() => setActiveRoom(room._id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg mb-1 transition-all ${
                  activeRoom === room._id ? 'bg-primary-600/90 dark:bg-primary-600/80 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'}`}>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden flex items-center justify-center flex-shrink-0">
                    <AvatarImage src={otherUser?.avatar} name={otherUser?.name} fallbackClassName="text-[10px] font-bold text-slate-500 dark:text-slate-400" />
                  </div>
                  <div className="flex-1 flex items-center justify-between min-w-0">
                    <span className="text-sm font-medium truncate pr-2">{otherUser.name}</span>
                    {isOnline(otherUser._id) && (
                      <span className="w-2 h-2 bg-emerald-400 rounded-full flex-shrink-0 shadow-[0_0_8px_rgba(52,211,153,0.8)]"></span>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
        {/* Online count */}
        <div className="p-3 border-t border-slate-200 dark:border-white/10">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-block w-2 h-2 bg-emerald-400 rounded-full mr-1.5 shadow-[0_0_8px_rgba(52,211,153,0.8)]"></span>
            {onlineUsers.length} online
          </p>
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col min-w-0 bg-white/60 dark:bg-black/20 backdrop-blur-sm transition-colors">
        {/* Header: a private conversation shows the other person; "#" is only for group rooms */}
        {activeRoom ? (
          <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3 flex items-center gap-3 bg-white/40 dark:bg-white/5 backdrop-blur-md z-10 shadow-sm">
            {isDM ? (
              <>
                <div className="relative flex-shrink-0">
                  <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-500/20 overflow-hidden flex items-center justify-center">
                    <AvatarImage src={other?.avatar} name={other?.name} fallbackClassName="text-primary-700 font-bold dark:text-primary-300" />
                  </div>
                  <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-slate-900 ${otherOnline ? 'bg-emerald-400' : 'bg-slate-300 dark:bg-slate-600'}`}
                    title={otherOnline ? 'Online' : 'Offline'} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-bold text-slate-900 dark:text-white text-base leading-tight tracking-tight truncate">{other?.name || 'Conversation'}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {roleLine(other)}{roleLine(other) && ' · '}
                    <span className={otherOnline ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>{otherOnline ? 'Online' : 'Offline'}</span>
                  </p>
                </div>
              </>
            ) : (
              <>
                <Hash className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                <h2 className="font-bold text-slate-900 dark:text-white text-lg tracking-tight">{activeRoom}</h2>
              </>
            )}
          </div>
        ) : (
          <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3 flex items-center gap-2 bg-white/40 dark:bg-white/5 backdrop-blur-md z-10 shadow-sm">
            <h2 className="font-bold text-slate-900 dark:text-white text-lg tracking-tight">Messages</h2>
          </div>
        )}

        {/* Messages */}
        <div ref={messagesContainerRef} onScroll={(e) => { if (e.currentTarget.scrollTop < 60) loadOlder(); }}
          className="flex-1 overflow-y-auto p-4">
          {loadingOlder && <p className="text-center text-xs text-slate-400 py-1">Loading older messages…</p>}
          {!activeRoom ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <div className="w-14 h-14 rounded-2xl bg-primary-50 dark:bg-primary-500/10 flex items-center justify-center mb-4">
                <MessageSquare className="w-7 h-7 text-primary-500 dark:text-primary-300" />
              </div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100">{roomsLoaded && myRooms.length === 0 ? 'No conversations yet' : 'Select a conversation'}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                {roomsLoaded && myRooms.length === 0
                  ? 'Open someone\'s profile and choose Message to start chatting.'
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
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <MessageSquare className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">No messages yet. Say hello!</p>
            </div>
          ) : messages.map((msg, i) => {
            const isMine = senderId(msg) === String(user?._id);
            const prev = messages[i - 1];
            const date = new Date(msg.createdAt);
            const newDay = !prev || !isSameDay(new Date(prev.createdAt), date);
            // the avatar and name only appear on the first message of a run from the same sender
            const first = newDay || senderId(prev) !== senderId(msg);
            return (
              <div key={msg._id}>
                {newDay && (
                  <div className="flex items-center gap-3 my-4" role="separator">
                    <span className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{dayLabel(date)}</span>
                    <span className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
                  </div>
                )}
                <div className={`flex items-end gap-2 ${first && i > 0 && !newDay ? 'mt-3' : 'mt-0.5'} ${isMine ? 'flex-row-reverse' : ''}`}>
                  {!isMine && (
                    <div className={`w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20 ${first ? 'visible' : 'invisible'}`}>
                      <AvatarImage src={msg.sender?.avatar} name={msg.sender?.name} fallbackClassName="text-primary-700 text-xs font-bold dark:text-primary-300" />
                    </div>
                  )}
                  <div className={`max-w-xs lg:max-w-md group ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                    {first && !isMine && (
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1 ml-1">{msg.sender?.name}</span>
                    )}
                    <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap shadow-sm ${
                      isMine
                        ? 'bg-primary-600 text-white rounded-br-sm'
                        : 'bg-white/90 dark:bg-white/10 border border-slate-200 dark:border-white/20 text-slate-900 dark:text-white rounded-bl-sm backdrop-blur-md'
                    } ${msg.isDeleted ? 'opacity-50 italic' : ''}`}>
                      {msg.content}
                    </div>
                    <div className={`flex items-center gap-1.5 mt-0.5 mx-1 ${isMine ? 'flex-row-reverse' : ''}`}>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">{format(date, 'h:mm a')}</span>
                      {isMine && !msg.isDeleted && (msg.readBy?.length > 0
                        ? <CheckCheck className="w-3.5 h-3.5 text-primary-500 dark:text-primary-300" aria-label="Read" />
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

          {/* Typing indicator */}
          {typingUsers.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-gray-400 pl-9">
              <div className="flex gap-0.5">
                {[0,1,2].map(i => (
                  <span key={i} className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: `${i*0.15}s` }} />
                ))}
              </div>
              {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing…
            </div>
          )}
        </div>

        {/* Input: Enter sends, Shift+Enter starts a new line */}
        {activeRoom && (
          <div className="border-t border-slate-200 dark:border-white/10 p-4 bg-white/40 dark:bg-white/5 backdrop-blur-md z-10">
            <form onSubmit={handleSend}
              className="flex items-end gap-2 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900/60 p-2 focus-within:ring-2 focus-within:ring-primary-500/40">
              <textarea
                rows={1}
                ref={composerRef}
                className="flex-1 resize-none bg-transparent px-2 py-1.5 text-sm max-h-32 outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
                placeholder={`Message ${other?.name || '...'}`}
                value={input}
                onChange={handleTyping}
                onKeyDown={handleKeyDown}
                maxLength={2000}
                aria-label="Message"
              />
              <button type="submit" disabled={!input.trim()} aria-label="Send message" title="Send (Enter)"
                className="w-9 h-9 flex items-center justify-center bg-primary-600 text-white rounded-xl hover:bg-primary-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex-shrink-0">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
