import { useState } from 'react';
import { Link } from 'react-router-dom';
import { eventApi } from '../api';
import useAuthStore from '../../auth/store';
import Spinner from '../../../components/ui/Spinner';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import { Calendar, Clock, Users, Plus, Search, Video, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import AvatarImage from '../../../components/ui/AvatarImage';

const TYPE_STYLES = {
  webinar:    'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300',
  workshop:   'bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-300',
  talk:       'bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300',
  networking: 'bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300',
  other:      'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

export default function EventList() {
  const { user } = useAuthStore();
  const [filter, setFilter] = useState('all');

  // The type filter is applied on the server, so "Load more" always continues the filtered list
  const list = usePagedList(async (page) => {
    const { data } = await eventApi.getAll({ page, limit: 20, type: filter !== 'all' ? filter : undefined });
    return { items: data.events || [], total: data.total, pages: data.pages };
  }, [filter]);

  if (!list.loaded) return <Spinner full />;

  const filtered = list.items;
  const types = ['all','webinar','workshop','talk','networking'];

  return (
    <div className="p-6 max-w-5xl mx-auto animate-fade-in">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="page-title">Events & Webinars</h1>
          <p className="page-subtitle">Attend sessions hosted by alumni and industry experts</p>
        </div>
        {['alumni','admin'].includes(user?.role) && (
          <Link to="/events/create" className="btn-primary"><Plus className="w-4 h-4" /> Create Event</Link>
        )}
      </div>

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

      {filtered.length === 0 ? (
        <div className="card p-14 text-center">
          <Calendar className="w-12 h-12 text-slate-200 mx-auto mb-3" />
          <p className="font-semibold text-slate-400">No events found</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map(ev => (
            <div key={ev._id} className="card-hover p-5">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`badge capitalize ${TYPE_STYLES[ev.type] || 'badge-gray'}`}>{ev.type}</span>
                    {new Date(ev.scheduledAt) > new Date() && <span className="badge-success">Upcoming</span>}
                  </div>
                  <h3 className="font-bold text-slate-900 text-base leading-snug dark:text-white">{ev.title}</h3>
                </div>
              </div>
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
              {ev.host && (
                <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl mb-4 dark:bg-slate-800/50">
                  <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20">
                    <AvatarImage src={ev.host.avatar} name={ev.host.name} fallbackClassName="text-primary-700 font-bold text-xs dark:text-primary-300" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Hosted by</p>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{ev.host.name}</p>
                  </div>
                </div>
              )}
              <Link to={`/events/${ev._id}`} className="btn-primary w-full text-sm">
                <ExternalLink className="w-4 h-4" /> View Details & RSVP
              </Link>
            </div>
          ))}
          {list.hasMore && <div className="md:col-span-2"><LoadMore onClick={list.loadMore} loading={list.loadingMore} shown={filtered.length} total={list.total} /></div>}
        </div>
      )}
    </div>
  );
}
