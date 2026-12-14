import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { sessionsForDashboardQuery } from '../../mentorship/queries';
import { useUpdateSession } from '../../mentorship/hooks';
import useAuthStore from '../../auth/store';
import { canJoinSession, getDmRoomId } from '../../mentorship/sessionTime';
import ConfirmSessionModal from '../../mentorship/components/ConfirmSessionModal';
import StatCard from '../../../components/ui/StatCard';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import { BookOpen, CheckCircle, Clock, Plus, Users, Star, Video, Calendar, MessageSquare, Pencil } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';

export default function AlumniDashboard() {
  const { user } = useAuthStore();
  const [modalState, setModalState] = useState(null); // { session, mode: 'confirm' | 'reschedule' }
  const sessionsQ = useQuery(sessionsForDashboardQuery());
  const sessions = sessionsQ.data || [];
  const loading = sessionsQ.isPending;

  const updateSession = useUpdateSession();
  const decline = (session) => {
    if (!window.confirm(`Decline the session request "${session.title}"?`)) return;
    updateSession.mutate(
      { id: session._id, patch: { status: 'cancelled' } },
      {
        onSuccess: () => toast.success('Session request declined'),
        onError: (err) => toast.error(err.response?.data?.error || 'Failed to decline session'),
      }
    );
  };

  if (loading) return <PageSkeleton />;

  const pending   = sessions.filter(s => s.status === 'pending');
  const confirmed = sessions.filter(s => s.status === 'confirmed');
  const completed = sessions.filter(s => s.status === 'completed');
  const avgRating = completed.filter(s => s.rating).reduce((a, b, _, arr) => a + b.rating / arr.length, 0);

  return (
    <PageContainer className="space-y-6">
      {/* ── Hero Banner ── */}
      <div className="card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-80 dark:opacity-40"
          style={{ background: 'radial-gradient(circle at 85% 30%, rgba(37,99,235,0.12), transparent 65%)' }}
        />
        <div className="relative z-10 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Welcome back, <span className="text-primary-600 dark:text-primary-400">{user?.name?.split(' ')[0]}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review mentorship requests, coordinate times in chat, and manage upcoming calls.
          </p>
        </div>
        <Link to="/events/create" className="btn-primary relative z-10 flex-shrink-0">
          <Plus className="w-4 h-4" /> Host Event
        </Link>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <StatCard icon={Clock}       label="Pending Requests" value={pending.length}   subtitle="Awaiting your response" color="amber"   to="/sessions" />
        <StatCard icon={BookOpen}    label="Confirmed"        value={confirmed.length} subtitle="Upcoming 1-on-1 calls"  color="primary" to="/sessions" />
        <StatCard icon={CheckCircle} label="Completed"        value={completed.length} subtitle="Students mentored"      color="green"   to="/sessions" />
        <StatCard icon={Star}        label="Avg Rating"       value={avgRating ? avgRating.toFixed(1) : '—'} subtitle="From student feedback" color="primary" />
      </div>

      {/* ── Requests + Sessions ── */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="card p-5 flex flex-col">
          <div className="card-section-header">
            <h2 className="card-section-title">
              <span className="w-7 h-7 bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 rounded-lg flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
              Pending Requests
            </h2>
            {pending.length > 0 && (
              <span className="badge-warning">{pending.length} new</span>
            )}
          </div>
          {pending.length === 0 ? (
            <div className="text-center py-9 px-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-200 dark:border-slate-800 my-auto">
              <CheckCircle className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">All caught up — no pending requests.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pending.map(s => {
                const roomId = getDmRoomId(user?._id, s.mentee?._id);
                return (
                  <div key={s._id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-2xl border border-amber-200/70 bg-amber-50/40 dark:bg-amber-500/10 dark:border-amber-500/25">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20">
                        <AvatarImage src={s.mentee?.avatar} name={s.mentee?.name} fallbackClassName="text-primary-700 font-bold text-sm dark:text-primary-300" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{s.mentee?.name}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{s.title}</p>
                        <p className="text-[11px] text-primary-600 dark:text-primary-400 font-semibold mt-0.5">
                          {s.scheduledAt
                            ? `Preferred: ${format(new Date(s.scheduledAt), 'MMM d, h:mm a')}`
                            : 'Time TBD · Discuss in chat'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {roomId && (
                        <Link
                          to={`/chat/${roomId}`}
                          className="btn-secondary btn-sm !px-2.5"
                          title="Message student to decide time"
                          aria-label="Message student"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <button
                        onClick={() => setModalState({ session: s, mode: 'confirm' })}
                        className="btn-primary btn-sm !bg-emerald-600 !border-emerald-600 hover:!bg-emerald-700 flex-1 sm:flex-initial"
                      >
                        Schedule
                      </button>
                      <button
                        onClick={() => decline(s)}
                        className="btn-secondary btn-sm"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card p-5 flex flex-col">
          <div className="card-section-header">
            <h2 className="card-section-title">
              <span className="w-7 h-7 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </span>
              Upcoming Sessions
            </h2>
            <Link to="/sessions" className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline">View all</Link>
          </div>
          {confirmed.length === 0 ? (
            <div className="text-center py-9 px-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-200 dark:border-slate-800 my-auto">
              <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">No confirmed sessions scheduled.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {confirmed.map(s => {
                const live = canJoinSession(s);
                return (
                  <div key={s._id} className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{s.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {s.mentee?.name} · {s.scheduledAt ? format(new Date(s.scheduledAt), 'MMM d, h:mm a') : 'Time TBD'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setModalState({ session: s, mode: 'reschedule' })}
                        className="btn-secondary btn-sm !px-2.5"
                        title="Reschedule or edit meeting link"
                        aria-label="Edit schedule or link"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {s.meetLink ? (
                        <a
                          href={s.meetLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`btn-sm ${live ? 'btn-primary' : 'btn-secondary !text-primary-600 dark:!text-primary-400'}`}
                        >
                          <Video className="w-3.5 h-3.5" /> {live ? 'Join Live' : 'Meet Link'}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setModalState({ session: s, mode: 'reschedule' })}
                          className="btn-primary btn-sm"
                        >
                          Add Link
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ── Share expertise banner ── */}
      <div
        className="rounded-2xl overflow-hidden p-6 shadow-sm border border-primary-700/40"
        style={{ background: 'linear-gradient(135deg, #0b132b 0%, #1e3a8a 60%, #2563eb 100%)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-white">
            <h3 className="text-lg font-bold">Share your experience</h3>
            <p className="text-slate-300 text-sm mt-0.5">Host a talk or workshop for students.</p>
          </div>
          <Link to="/events/create"
            className="inline-flex items-center justify-center gap-2 bg-white text-slate-900 font-semibold px-5 py-2.5 rounded-xl hover:bg-primary-50 transition-all shadow-sm text-sm flex-shrink-0">
            <Plus className="w-4 h-4" /> Create Event
          </Link>
        </div>
      </div>

      {modalState && (
        <ConfirmSessionModal
          session={modalState.session}
          mode={modalState.mode}
          onClose={() => setModalState(null)}
        />
      )}
    </PageContainer>
  );
}
