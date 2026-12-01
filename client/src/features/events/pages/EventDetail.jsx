import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { eventApi } from '../api';
import useAuthStore from '../../auth/store';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import { Calendar, Users, Clock, Video, ArrowLeft, Trash2, Edit } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';
import { qk } from '../../../lib/queryKeys';

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Cached per event: revisiting shows it at once and refreshes it quietly
  const { data: event, isPending: loading } = useQuery({
    queryKey: qk.events.detail(id),
    queryFn: () => eventApi.getOne(id).then(r => r.data.event),
  });

  // RSVP / cancel: update this event now; the lists show attendee counts, so they refetch
  const rsvpMutation = useMutation({
    mutationFn: () => eventApi.rsvp(id).then(r => r.data),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.events.detail(id), prev => prev && ({
        ...prev,
        attendees: data.attending
          ? [...(prev.attendees || []), { _id: user._id, name: user.name, avatar: user.avatar }]
          : (prev.attendees || []).filter(a => a._id !== user._id),
      }));
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: qk.events.all() });
    },
    onError: (err) => toast.error(err.response?.data?.error || 'RSVP failed'),
  });
  const rsvpLoading = rsvpMutation.isPending;
  const handleRSVP = () => rsvpMutation.mutate();

  const deleteMutation = useMutation({
    mutationFn: () => eventApi.delete(id),
    onSuccess: () => {
      toast.success('Event deleted');
      queryClient.removeQueries({ queryKey: qk.events.detail(id) });
      queryClient.invalidateQueries({ queryKey: qk.events.all() });
      queryClient.invalidateQueries({ queryKey: qk.me.summary() }); // upcoming events on the dashboard
      navigate('/events');
    },
    onError: () => toast.error('Delete failed'),
  });
  const handleDelete = () => {
    if (!window.confirm('Delete this event?')) return;
    deleteMutation.mutate();
  };

  if (loading) return <PageSkeleton />;
  if (!event) return <PageContainer><p className="text-slate-500 dark:text-slate-400">Event not found.</p></PageContainer>;

  const isAttending = event.attendees?.some(a => a._id === user?._id || a === user?._id);
  const isHost = event.host?._id === user?._id || event.host === user?._id;
  const isPastEvent = new Date(event.scheduledAt) < new Date();
  const isFull = event.attendees?.length >= event.maxAttendees;

  return (
    <PageContainer>
      <Link to="/events" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6 dark:text-slate-400 dark:hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to Events
      </Link>

      {event.banner && (
        <img src={event.banner} alt="" className="w-full h-56 object-cover rounded-2xl mb-6" />
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{event.title}</h1>
              {(isHost || user?.role === 'admin') && (
                <div className="flex gap-2 flex-shrink-0">
                  <button onClick={handleDelete}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-all dark:text-red-400 dark:hover:bg-red-500/15">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className="badge bg-primary-100 text-primary-700 capitalize dark:bg-primary-500/20 dark:text-primary-300">{event.type}</span>
              <span className={`badge capitalize ${event.status === 'live' ? 'bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400' : 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                {event.status === 'live' ? <><span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" /> Live Now</> : event.status}
              </span>
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300">
              <Calendar className="w-4 h-4 text-primary-500 dark:text-primary-400" />
              {format(new Date(event.scheduledAt), 'EEEE, MMMM d yyyy')}
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300">
              <Clock className="w-4 h-4 text-primary-500 dark:text-primary-400" />
              {format(new Date(event.scheduledAt), 'h:mm a')} · {event.duration} minutes
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300">
              <Users className="w-4 h-4 text-primary-500 dark:text-primary-400" />
              {event.attendees?.length || 0} / {event.maxAttendees} registered
            </div>
            {event.meetLink && isAttending && (
              <a href={event.meetLink} target="_blank" rel="noreferrer"
                className="flex items-center gap-2 text-sm text-primary-600 font-medium hover:underline dark:text-primary-400">
                <Video className="w-4 h-4" /> Join Meeting Link
              </a>
            )}
          </div>

          <div className="card p-5">
            <h2 className="font-semibold text-gray-900 mb-3 dark:text-white">About this event</h2>
            <p className="text-gray-600 whitespace-pre-wrap text-sm leading-relaxed dark:text-slate-300">{event.description}</p>
          </div>

          {event.tags?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {event.tags.map(tag => (
                <span key={tag} className="badge bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300">#{tag}</span>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* RSVP card */}
          <div className="card p-5">
            <div className="text-center mb-4">
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{event.attendees?.length || 0}</p>
              <p className="text-sm text-gray-500 dark:text-slate-400">of {event.maxAttendees} spots taken</p>
              <div className="w-full bg-gray-100 rounded-full h-2 mt-2 dark:bg-slate-800">
                <div className="bg-primary-500 h-2 rounded-full transition-all"
                  style={{ width: `${Math.min(100, ((event.attendees?.length || 0) / event.maxAttendees) * 100)}%` }} />
              </div>
            </div>
            {event.status !== 'cancelled' && event.status !== 'completed' && !isPastEvent && (
              <button onClick={handleRSVP} disabled={rsvpLoading || (isFull && !isAttending)}
                className={`w-full font-medium py-2.5 rounded-xl transition-all ${
                  isAttending ? 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/30 dark:hover:bg-red-500/15'
                  : isFull ? 'bg-gray-100 text-gray-400 cursor-not-allowed dark:bg-slate-800'
                  : 'btn-primary'}`}>
                {rsvpLoading ? 'Processing…' : isAttending ? 'Cancel RSVP' : isFull ? 'Event Full' : 'Register Now'}
              </button>
            )}
            {isPastEvent && <p className="text-sm text-center text-slate-500 dark:text-slate-400">This event has already taken place.</p>}
          </div>

          {/* Host */}
          {event.host && (
            <div className="card p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3 dark:text-slate-400">Hosted by</p>
              <Link to={`/profile/${event.host._id}`} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden dark:bg-primary-500/20">
                  <AvatarImage src={event.host.avatar} name={event.host.name} fallbackClassName="text-primary-700 font-bold dark:text-primary-300" />
                </div>
                <div>
                  <p className="font-medium text-sm text-gray-900 dark:text-white">{event.host.name}</p>
                  <p className="text-xs text-gray-400">{event.host.currentRole}</p>
                </div>
              </Link>
            </div>
          )}

          {/* Attendees preview */}
          {event.attendees?.length > 0 && (
            <div className="card p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3 dark:text-slate-400">Attendees</p>
              <div className="flex flex-wrap gap-1.5">
                {event.attendees.slice(0,12).map((a, i) => (
                  <div key={i} className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden dark:bg-primary-500/20" title={a.name}>
                    <AvatarImage src={a.avatar} name={a.name} fallbackClassName="text-primary-700 text-xs font-bold dark:text-primary-300" />
                  </div>
                ))}
                {event.attendees.length > 12 && (
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs text-gray-500 dark:bg-slate-800 dark:text-slate-400">
                    +{event.attendees.length - 12}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
