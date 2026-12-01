import { useEffect, useState, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCircle, Check } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { recentNotificationsQuery } from '../../features/notifications/queries';
import { useMarkAllRead, useMarkRead, useUnreadCount } from '../../features/notifications/hooks';
import { notificationMeta, UNREAD_ROW } from '../../features/notifications/notificationTypes';
import { formatDistanceToNow } from 'date-fns';

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // Cached: the number is there at once, and a new notification over the socket updates it (see socketCache.js).
  // The five latest are fetched only while the dropdown is open, and refresh quietly each time it opens.
  const unread = useUnreadCount();
  const recent = useQuery({ ...recentNotificationsQuery(), enabled: isOpen });
  const notifications = recent.data || [];
  const loading = recent.isPending && isOpen;
  const markAllRead = useMarkAllRead();
  const markRead = useMarkRead();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Escape closes it, and so does going to another page
  const { pathname } = useLocation();
  useEffect(() => { setIsOpen(false); }, [pathname]);
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setIsOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const handleMarkAllRead = (e) => {
    e.stopPropagation();
    markAllRead.mutate();
  };

  const handleNotificationClick = (notif) => {
    setIsOpen(false);
    if (!notif.isRead) markRead.mutate(notif._id);
    if (notif.link) navigate(notif.link);
  };

  return (
    <div className="sm:relative" ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications" aria-expanded={isOpen}
        className={`relative p-2.5 rounded-xl transition-all ${isOpen ? 'bg-slate-200 dark:bg-white/10 text-slate-900 dark:text-white shadow-inner' : 'text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white'}`}
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span
            aria-label={`${unread} unread notifications`}
            className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger-500 text-white text-[10px] font-bold leading-none flex items-center justify-center ring-2 ring-white dark:ring-slate-900 pointer-events-none"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {isOpen && (
        // Phones: a full-width sheet under the top bar. From sm up: right edge aligned with the bell, at most 24rem wide
        <div className="absolute inset-x-2 top-full mt-2 sm:inset-x-auto sm:right-0 sm:w-96 sm:max-w-[calc(100vw-1rem)] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/15 shadow-float z-[100] animate-scale-in overflow-hidden origin-top-right">
          <div className="p-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-slate-100/50 dark:bg-white/5">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">Notifications</h3>
              {unread > 0 && <span className="badge-primary text-[10px] py-0.5">{unread} new</span>}
            </div>
            {unread > 0 && (
              <button onClick={handleMarkAllRead} className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 flex items-center gap-1 transition-colors">
                <Check className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {loading ? (
              <div className="p-8 text-center">
                <div className="w-6 h-6 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-2 dark:border-primary-500/30" />
                <p className="text-xs text-slate-400">Loading notifications...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center">
                <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800/50 rounded-full flex items-center justify-center mb-3 border border-slate-100 dark:border-slate-700">
                  <CheckCircle className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                </div>
                <p className="font-semibold text-slate-600 dark:text-slate-300 text-sm">All caught up!</p>
                <p className="text-xs text-slate-400 mt-1">Check back later for new updates.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {notifications.map((n) => {
                  const { Icon, classes } = notificationMeta(n.type);
                  return (
                    <button key={n._id} onClick={() => handleNotificationClick(n)}
                      className={`w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors ${!n.isRead ? UNREAD_ROW : ''}`}>
                      <div className={`w-9 h-9 rounded-xl ${classes.bg} border ${classes.ring} flex items-center justify-center flex-shrink-0`}>
                        <Icon className={`w-[18px] h-[18px] ${classes.icon}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm line-clamp-2 break-words ${!n.isRead ? 'font-bold text-slate-900 dark:text-white' : 'font-semibold text-slate-700 dark:text-slate-300'}`}>
                          {n.title}
                        </p>
                        <p className={`text-xs mt-0.5 leading-relaxed line-clamp-2 break-words ${!n.isRead ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                          {n.message}
                        </p>
                        <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-1.5 uppercase tracking-wide">
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-primary-500 flex-shrink-0 mt-2" aria-label="Unread" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-3 border-t border-slate-200 dark:border-white/10 bg-slate-100/50 dark:bg-white/5">
            <Link to="/notifications" onClick={() => setIsOpen(false)}
              className="block w-full py-2.5 text-center text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl transition-colors border border-transparent hover:border-slate-300 dark:hover:border-white/20">
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
