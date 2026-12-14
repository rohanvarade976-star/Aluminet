import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuthStore from '../../auth/store';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import { eventsListArgs } from '../queries';
import { Calendar, Clock, Users, Plus, CheckCircle2, ArrowUpRight } from 'lucide-react';
import { format } from 'date-fns';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

const TYPE_STYLES = {
  webinar:    { badge: 'bg-primary-50 text-primary-700 border-primary-200/70 dark:bg-primary-500/15 dark:text-primary-300 dark:border-primary-500/30', bar: 'from-primary-500 to-primary-600' },
  workshop:   { badge: 'bg-ai-50 text-ai-700 border-ai-200/70 dark:bg-ai-500/15 dark:text-ai-300 dark:border-ai-500/30',                                 bar: 'from-ai-500 to-ai-600' },
  talk:       { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30', bar: 'from-emerald-400 to-emerald-600' },
  networking: { badge: 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',             bar: 'from-amber-400 to-orange-500' },
  other:      { badge: 'badge-gray',                                                                                                                   bar: 'from-slate-400 to-slate-500' },
};

function EventCard({ ev, past, registered }) {
  const navigate = useNavigate();
  const d = new Date(ev.scheduledAt);
  const style = TYPE_STYLES[ev.type] || TYPE_STYLES.other;
  const count = ev.attendees?.length || 0;
  const max = ev.maxAttendees || 100;
  const fillPct = Math.min(100, Math.round((count / max) * 100));
  const openEvent = () => navigate(`/events/${ev._id}`);

  return (
    <article
      onClick={openEvent}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEvent(); } }}
      role="link"
      tabIndex={0}
      className={`group relative flex flex-col h-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.05)] hover:shadow-[0_16px_34px_-10px_rgba(15,23,42,0.13)] dark:hover:shadow-[0_16px_34px_-10px_rgba(0,0,0,0.55)] hover:border-primary-300/80 dark:hover:border-primary-500/40 hover:-translate-y-0.5 transition-all duration-200 overflow-hidden cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-500 ${past ? 'opacity-85' : ''}`}
    >
      {/* Colored top accent strip */}
      <div className={`h-1.5 w-full bg-gradient-to-r ${past ? 'from-slate-300 to-slate-400 dark:from-slate-700 dark:to-slate-600' : style.bar}`} />

      <div className="p-5 flex flex-col flex-1">
        {/* Header: Date block + Badges + Title */}
        <div className="flex items-start gap-3.5">
          <div className={`w-13 min-w-[52px] rounded-2xl flex flex-col items-center justify-center py-2 px-2.5 flex-shrink-0 border ${
            past
              ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
              : 'bg-primary-50/90 dark:bg-primary-500/15 border-primary-100 dark:border-primary-500/25 text-primary-600 dark:text-primary-400'
          }`}>
            <span className="text-[10px] uppercase tracking-wider font-bold leading-none">{format(d, 'MMM')}</span>
            <span className="text-lg font-extrabold leading-none mt-1 tabular-nums text-slate-900 dark:text-white">{format(d, 'd')}</span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
              <span className={`badge text-[11px] capitalize border ${style.badge}`}>{ev.type}</span>
              {past ? (
                <span className="badge-gray text-[11px]">Past</span>
              ) : registered ? (
                <span className="badge-success text-[11px]"><CheckCircle2 className="w-3 h-3" /> Registered</span>
              ) : null}
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors leading-snug line-clamp-1">
              {ev.title}
            </h3>
          </div>
        </div>

        {/* Recessed Summary + Time & Seat Progress */}
        <div className="mt-4 p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex-1 flex flex-col justify-between gap-3">
          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">{ev.description}</p>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-primary-500 dark:text-primary-400" />
                {format(d, 'h:mm a')} · {ev.duration} min
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                {count}/{max} seats
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-700/70 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${past ? 'from-slate-400 to-slate-500' : style.bar}`}
                style={{ width: `${Math.max(fillPct, 4)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Host Footer */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          {ev.host && (
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 ring-1 ring-slate-200 dark:ring-slate-700 dark:bg-primary-500/20">
                <AvatarImage src={ev.host.avatar} name={ev.host.name} fallbackClassName="text-primary-700 font-bold text-[10px] dark:text-primary-300" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">{ev.host.name}</p>
                <p className="text-[10px] text-slate-400">Host</p>
              </div>
            </div>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 group-hover:gap-1.5 transition-all flex-shrink-0 ml-auto">
            {past ? 'Recap' : registered ? 'View pass' : 'Register'}
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </span>
        </div>
      </div>
    </article>
  );
}

function EventGrid({ list, past, userId }) {
  return (
    <div className="grid md:grid-cols-2 gap-5">
      {list.items.map(ev => (
        <EventCard key={ev._id} ev={ev} past={past}
          registered={ev.attendees?.some(a => String(a?._id || a) === String(userId))} />
      ))}
      {list.hasMore && <div className="md:col-span-2"><LoadMore onClick={list.loadMore} loading={list.loadingMore} shown={list.items.length} total={list.total} /></div>}
    </div>
  );
}

export default function EventList() {
  const { user } = useAuthStore();
  const [filter, setFilter] = useState('all');

  const type = filter !== 'all' ? filter : undefined;
  const upcoming = usePagedList(...eventsListArgs({ type, when: 'upcoming' }));
  const past = usePagedList(...eventsListArgs({ type, when: 'past' }));

  if (!upcoming.loaded || !past.loaded) return <PageSkeleton />;

  const types = ['all', 'webinar', 'workshop', 'talk', 'networking'];
  const nothing = upcoming.items.length === 0 && past.items.length === 0;

  return (
    <PageContainer>
      <PageHeader icon={Calendar} title="Events" subtitle="Talks, workshops, and alumni sessions"
        actions={['alumni', 'admin'].includes(user?.role) && <Link to="/events/create" className="btn-primary"><Plus className="w-4 h-4" /> Create Event</Link>} />

      {/* Filter Pills */}
      <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hidden pb-1 -mx-1 px-1 [&>*]:flex-shrink-0 sm:flex-wrap">
        {types.map(t => (
          <button key={t} onClick={() => setFilter(t)}
            className={`px-3.5 py-1.5 rounded-xl text-sm font-semibold capitalize transition-all border ${
              filter === t ? 'bg-primary-600 text-white border-primary-600 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700 dark:hover:border-slate-600'}`}>
            {t}
          </button>
        ))}
      </div>

      {nothing ? (
        <div className="card p-14 text-center">
          <Calendar className="w-12 h-12 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
          <p className="font-semibold text-slate-400">No events found</p>
        </div>
      ) : (
        <>
          {upcoming.items.length > 0
            ? <EventGrid list={upcoming} past={false} userId={user?._id} />
            : <p className="text-sm text-slate-500 dark:text-slate-400">No upcoming events right now.</p>}

          {past.items.length > 0 && (
            <section className="mt-10">
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Past Events</h2>
                <span className="flex-1 h-px bg-slate-200/80 dark:bg-slate-800" />
              </div>
              <EventGrid list={past} past userId={user?._id} />
            </section>
          )}
        </>
      )}
    </PageContainer>
  );
}
