import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useUpdateSession } from '../hooks';
import useAuthStore from '../../auth/store';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import ConfirmSessionModal from '../components/ConfirmSessionModal';
import { canJoinSession, getDmRoomId } from '../sessionTime';
import { format } from 'date-fns';
import {
  CheckCircle, Clock, XCircle, Video, Star, BookOpen,
  MessageSquare, Copy, Check, Calendar, Pencil, Link2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { ROLES } from '../../../constants/roles';
import AvatarImage from '../../../components/ui/AvatarImage';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import { sessionsListArgs } from '../queries';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

const STATUS = {
  pending:   { style: 'badge-warning', icon: Clock,       accent: 'from-amber-400 to-amber-500' },
  confirmed: { style: 'badge-success', icon: CheckCircle, accent: 'from-emerald-400 to-emerald-600' },
  completed: { style: 'badge-primary', icon: CheckCircle, accent: 'from-primary-500 to-primary-600' },
  cancelled: { style: 'badge-danger',  icon: XCircle,     accent: 'from-rose-400 to-rose-500' },
};

function RatingModal({ session, onClose, onSubmit }) {
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 dark:border dark:border-slate-800 dark:text-slate-100 rounded-2xl p-6 w-full max-w-sm shadow-xl animate-scale-in">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Rate this session</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">How was your session with {session.mentor?.name}?</p>
        <div className="flex gap-2 mb-5 justify-center">
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} onClick={() => setRating(n)} className="transition-transform hover:scale-110">
              <Star className={`w-9 h-9 transition-colors ${n <= rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200 dark:text-slate-700'}`} />
            </button>
          ))}
        </div>
        <textarea className="input resize-none mb-4" rows={3} placeholder="Share your experience (optional)…"
          value={feedback} onChange={e => setFeedback(e.target.value)} />
        <div className="flex gap-3">
          <button onClick={onClose} className="btn-secondary flex-1">Skip</button>
          <button onClick={() => onSubmit(session._id, rating, feedback)} className="btn-primary flex-1">Submit</button>
        </div>
      </div>
    </div>
  );
}

export default function MySessions() {
  const { user } = useAuthStore();
  const [filter, setFilter] = useState('all');
  const [ratingSession, setRatingSession] = useState(null);
  const [scheduleModal, setScheduleModal] = useState(null); // { session, mode: 'confirm' | 'reschedule' }
  const [copiedId, setCopiedId] = useState(null);

  const list = usePagedList(...sessionsListArgs());
  const sessions = list.items;
  const loading = list.loading;

  const updateSession = useUpdateSession();
  const change = (id, patch, okText, failText = 'Failed', after) => updateSession.mutate({ id, patch }, {
    onSuccess: () => {
      list.edit(items => items.map(s => s._id === id ? { ...s, ...patch } : s));
      after?.();
      toast.success(okText);
    },
    onError: (err) => toast.error(err.response?.data?.error || failText),
  });

  const handleRate = (id, rating, feedback) => change(id, { rating, feedback }, 'Rating submitted!', 'Failed', () => setRatingSession(null));
  const handleMarkComplete = (id) => change(id, { status: 'completed' }, 'Session marked as completed');
  const handleCancel = (session) => {
    if (!window.confirm(`Cancel the session "${session.title}"? This can't be undone.`)) return;
    change(session._id, { status: 'cancelled' }, 'Session cancelled', 'Failed to cancel session');
  };

  const handleCopyLink = async (session) => {
    try {
      await navigator.clipboard.writeText(session.meetLink);
      setCopiedId(session._id);
      toast.success('Meeting link copied!');
      setTimeout(() => setCopiedId((prev) => (prev === session._id ? null : prev)), 2000);
    } catch {
      toast.error('Could not copy link');
    }
  };

  const handleModalSaved = (updated) => {
    list.edit(items => items.map(s => (s._id === updated._id ? { ...s, ...updated } : s)));
  };

  if (loading) return <PageSkeleton />;

  const filtered = filter === 'all' ? sessions : sessions.filter(s => s.status === filter);
  const tabs = ['all', 'pending', 'confirmed', 'completed', 'cancelled'];
  const counts = tabs.reduce((acc, t) => ({ ...acc, [t]: t === 'all' ? sessions.length : sessions.filter(s => s.status === t).length }), {});

  return (
    <PageContainer>
      <PageHeader icon={BookOpen} title="My Sessions" subtitle="Coordinate schedules, access meeting links, and track your mentorship sessions" />

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hidden pb-1 -mx-1 px-1 [&>*]:flex-shrink-0 sm:flex-wrap">
        {tabs.map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold capitalize transition-all border ${
              filter === s ? 'bg-primary-600 text-white border-primary-600 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700 dark:hover:border-slate-600'}`}>
            {s} {counts[s] > 0 && <span className={`text-xs px-1.5 py-0.5 rounded-full tabular-nums ${filter === s ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800'}`}>{counts[s]}</span>}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <Clock className="w-12 h-12 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
          <p className="font-semibold text-slate-400">No {filter === 'all' ? '' : filter} sessions</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map(session => {
            const st = STATUS[session.status] || STATUS.pending;
            const isAlumni = user.role === ROLES.ALUMNI;
            const other = isAlumni ? session.mentee : session.mentor;
            const roomId = getDmRoomId(user?._id, other?._id);
            const schedDate = session.scheduledAt ? new Date(session.scheduledAt) : null;
            const hasValidDate = schedDate && !Number.isNaN(schedDate.getTime());
            const isPastStart = hasValidDate && schedDate <= new Date();

            const canConfirm = isAlumni && session.status === 'pending';
            const canReschedule = isAlumni && session.status === 'confirmed';
            const canCancel = session.status === 'pending'
              || (session.status === 'confirmed' && (!hasValidDate || schedDate > new Date()));
            const canComplete = isAlumni && session.status === 'confirmed' && isPastStart;
            const canRate = session.status === 'completed' && user.role === ROLES.STUDENT && !session.rating;
            const canChat = Boolean(roomId && (session.status === 'pending' || session.status === 'confirmed'));
            const liveNow = canJoinSession(session);
            const hasFooterActions = Boolean(canConfirm || canReschedule || canCancel || canComplete || canRate || canChat);

            return (
              <div
                key={session._id}
                className="relative flex flex-col h-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.05)] hover:shadow-[0_12px_28px_-8px_rgba(15,23,42,0.12)] hover:border-slate-300/90 dark:hover:border-slate-700 transition-all duration-200 overflow-hidden"
              >
                {/* Status Accent Bar */}
                <div className={`h-1.5 w-full bg-gradient-to-r ${st.accent}`} />

                <div className="p-5 flex flex-col flex-1">
                  {/* Top Row: Calendar Date Block + Title + Status */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-13 h-13 min-w-[52px] rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex flex-col items-center justify-center py-2 px-2.5 flex-shrink-0">
                      {hasValidDate ? (
                        <>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400 leading-none">
                            {format(schedDate, 'MMM')}
                          </span>
                          <span className="text-lg font-extrabold text-slate-900 dark:text-white leading-none mt-1 tabular-nums">
                            {format(schedDate, 'd')}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 leading-none">
                            TIME
                          </span>
                          <span className="text-sm font-extrabold text-slate-700 dark:text-slate-200 leading-none mt-1">
                            TBD
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-base text-slate-900 dark:text-white leading-snug line-clamp-1">
                          {session.title}
                        </h3>
                        <span className={`badge capitalize text-[11px] flex-shrink-0 ${st.style}`}>
                          <st.icon className="w-3 h-3" /> {session.status}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="truncate">
                          {hasValidDate
                            ? `${format(schedDate, 'EEE, h:mm a')} · ${session.duration} min`
                            : `Time to be decided mutually · ${session.duration} min`}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Person Chip */}
                  {other && (
                    <Link
                      to={`/profile/${other._id}`}
                      className="mt-4 flex items-center gap-2.5 p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 hover:border-primary-200 dark:hover:border-primary-500/30 transition-colors group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                        <AvatarImage src={other.avatar} name={other.name} fallbackClassName="text-primary-700 font-bold text-xs dark:text-primary-300" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors truncate">
                          {other.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {isAlumni ? 'Student' : 'Alumni Mentor'}
                        </p>
                      </div>
                    </Link>
                  )}

                  {/* Topic Description */}
                  {session.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 line-clamp-2 leading-relaxed">
                      {session.description}
                    </p>
                  )}

                  {/* Mentor Notes */}
                  {session.notes && (
                    <div className="mt-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Alumnus note:</span> {session.notes}
                    </div>
                  )}

                  {/* Confirmed Session Meeting Link Panel */}
                  {session.status === 'confirmed' && (
                    session.meetLink ? (
                      <div className="mt-3.5 p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/25">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                            <Link2 className="w-3.5 h-3.5" /> Meeting Link
                          </span>
                          {liveNow && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 rounded-full">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Ready to join
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 truncate font-mono mb-2.5">
                          {session.meetLink}
                        </p>
                        <div className="flex items-center gap-2">
                          <a
                            href={session.meetLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-primary btn-sm flex-1 rounded-xl h-8 text-xs"
                          >
                            <Video className="w-3.5 h-3.5" /> Join Meeting
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(session)}
                            className="btn-secondary btn-sm rounded-xl h-8 px-2.5 text-xs"
                            title="Copy meeting link"
                          >
                            {copiedId === session._id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span className="hidden sm:inline">{copiedId === session._id ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3.5 p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/25 flex items-center justify-between gap-2">
                        <p className="text-xs text-amber-800 dark:text-amber-200 font-medium">
                          {isAlumni ? 'No meeting link added yet.' : 'Waiting for alumnus to share the meeting link.'}
                        </p>
                        {isAlumni && (
                          <button
                            type="button"
                            onClick={() => setScheduleModal({ session, mode: 'reschedule' })}
                            className="btn-primary btn-sm rounded-xl text-xs flex-shrink-0"
                          >
                            Add Link
                          </button>
                        )}
                      </div>
                    )
                  )}

                  {/* Rating Display */}
                  {session.rating && (
                    <div className="flex items-center gap-1.5 mt-3.5 p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20">
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        {[1, 2, 3, 4, 5].map(n => (
                          <Star key={n} className={`w-3.5 h-3.5 ${n <= session.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200 dark:text-slate-700'}`} />
                        ))}
                      </div>
                      {session.feedback && (
                        <span className="text-xs text-slate-600 dark:text-slate-300 ml-1 truncate italic">&quot;{session.feedback}&quot;</span>
                      )}
                    </div>
                  )}

                  {/* Footer Actions */}
                  {hasFooterActions && (
                    <div className="flex flex-wrap items-center gap-2 pt-4 mt-auto border-t border-slate-100 dark:border-slate-800">
                      {canConfirm && (
                        <button
                          type="button"
                          onClick={() => setScheduleModal({ session, mode: 'confirm' })}
                          className="btn-primary btn-sm flex-1 rounded-xl h-9 !bg-emerald-600 !border-emerald-600 hover:!bg-emerald-700"
                        >
                          <Calendar className="w-3.5 h-3.5" /> Accept &amp; Schedule
                        </button>
                      )}
                      {canReschedule && (
                        <button
                          type="button"
                          onClick={() => setScheduleModal({ session, mode: 'reschedule' })}
                          className="btn-secondary btn-sm rounded-xl h-9"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Reschedule / Link
                        </button>
                      )}
                      {canComplete && (
                        <button
                          type="button"
                          onClick={() => handleMarkComplete(session._id)}
                          className="btn-primary btn-sm rounded-xl h-9"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Mark Complete
                        </button>
                      )}
                      {canRate && (
                        <button
                          type="button"
                          onClick={() => setRatingSession(session)}
                          className="btn-primary btn-sm flex-1 rounded-xl h-9"
                        >
                          <Star className="w-3.5 h-3.5" /> Rate Session
                        </button>
                      )}
                      {canChat && (
                        <Link
                          to={`/chat/${roomId}`}
                          className="btn-secondary btn-sm rounded-xl h-9"
                          title="Discuss schedule in chat"
                        >
                          <MessageSquare className="w-3.5 h-3.5" /> Chat
                        </Link>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancel(session)}
                          className="btn-secondary btn-sm rounded-xl h-9 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:border-rose-200 dark:hover:border-rose-500/30 ml-auto"
                        >
                          <XCircle className="w-3.5 h-3.5" /> {isAlumni && session.status === 'pending' ? 'Decline' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {list.hasMore && (
            <div className="md:col-span-2">
              <LoadMore onClick={list.loadMore} loading={list.loadingMore} shown={sessions.length} total={list.total} />
            </div>
          )}
        </div>
      )}

      {ratingSession && <RatingModal session={ratingSession} onClose={() => setRatingSession(null)} onSubmit={handleRate} />}
      {scheduleModal && (
        <ConfirmSessionModal
          session={scheduleModal.session}
          mode={scheduleModal.mode}
          onClose={() => setScheduleModal(null)}
          onSaved={handleModalSaved}
        />
      )}
    </PageContainer>
  );
}
