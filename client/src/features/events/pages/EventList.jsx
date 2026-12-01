import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../../auth/store';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import { eventsListArgs } from '../queries';
import { Calendar, Clock, Users, Plus, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

const TYPE_STYLES = {
  webinar:    'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300',
  workshop:   'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300',
  talk:       'bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300',
  networking: 'bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300',
  other:      'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

function EventCard({ ev, past, registered }) {
  return (
    <div className={`card-hover p-5 flex flex-col h-full ${past ? 'opacity-90' : ''}`}>
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <span className={`badge capitalize ${TYPE_STYLES[ev.type] || 'badge-gray'}`}>{ev.type}</span>
        {past
          ? <span className="badge-gray opacity-80">Past</span>
          : <span className="badge-success">Upcoming</span>}
        {!past && registered && (
          <span className="badge-primary"><CheckCircle2 className="w-3 h-3" /> Registered</span>
        )}
      </div>
      <h3 className="font-bold text-slate-900 text-base leading-snug dark:text-white mb-2">{ev.title}</h3>
      <p className="text-sm text-slate-500 line-clamp-2 mb-4 dark:text-slate-400">{ev.description}</p>
      <div className="space-y-2 mb-4">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Calendar className="w-4 h-4 text-primary-500 flex-shrink-0 dark:text-primary-400" />
          <span>{format(new Date(ev.scheduledAt), 'MMMM d, yyyy')}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Clock className="w-4 h-4 text-primary-500 flex-shrink-0 dark:text-primary-400" />
          <span>{format(new Date(ev.scheduledAt), 'h:mm a')} · {ev.duration} minutes</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Users className="w-4 h-4 text-primary-500 flex-shrink-0 dark:text-primary-400" />
          <span>{ev.attendees?.length || 0} / {ev.maxAttendees} registered</span>
        </div>
      </div>
      <div className="mt-auto flex items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        {ev.host && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20">
              <AvatarImage src={ev.host.avatar} name={ev.host.name} fallbackClassName="text-primary-700 font-bold text-xs dark:text-primary-300" />
            </div>
            <span className="text-xs text-slate-500 truncate dark:text-slate-400">{ev.host.name}</span>
          </div>
        )}
        <Link to={`/events/${ev._id}`} className="btn-secondary btn-sm ml-auto flex-shrink-0">View details</Link>
      </div>
    </div>
  );
}

function EventGrid({ list, past, userId }) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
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

  // The type filter is applied on the server, so "Load more" always continues the filtered list.
  // Upcoming (soonest first) and past (most recent first) are two separate lists.
  const type = filter !== 'all' ? filter : undefined;
  const upcoming = usePagedList(...eventsListArgs({ type, when: 'upcoming' }));
  const past = usePagedList(...eventsListArgs({ type, when: 'past' }));

  if (!upcoming.loaded || !past.loaded) return <PageSkeleton />;

  const types = ['all','webinar','workshop','talk','networking'];
  const nothing = upcoming.items.length === 0 && past.items.length === 0;

  return (
    <PageContainer>
      <PageHeader icon={Calendar} title="Events & Webinars" subtitle="Attend sessions hosted by alumni and industry experts"
        actions={['alumni','admin'].includes(user?.role) && <Link to="/events/create" className="btn-primary"><Plus className="w-4 h-4" /> Create Event</Link>} />

      {/* Filter */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {types.map(t => (
          <button key={t} onClick={() => setFilter(t)}
            className={`px-3.5 py-1.5 rounded-xl text-sm font-semibold capitalize transition-all border ${
              filter === t ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700 dark:hover:border-slate-600'}`}>
            {t}
          </button>
        ))}
      </div>

      {nothing ? (
        <div className="card p-14 text-center">
          <Calendar className="w-12 h-12 text-slate-200 mx-auto mb-3" />
          <p className="font-semibold text-slate-400">No events found</p>
        </div>
      ) : (
        <>
          {upcoming.items.length > 0
            ? <EventGrid list={upcoming} past={false} userId={user?._id} />
            : <p className="text-sm text-slate-500 dark:text-slate-400">No upcoming events right now.</p>}

          {past.items.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Past events</h2>
              <EventGrid list={past} past userId={user?._id} />
            </section>
          )}
        </>
      )}
    </PageContainer>
  );
}
