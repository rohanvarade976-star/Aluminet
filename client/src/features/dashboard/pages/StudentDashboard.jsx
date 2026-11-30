import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { mentorApi } from '../../mentorship/api';
import { eventApi } from '../../events/api';
import { forumApi } from '../../forum/api';
import { userApi } from '../../profile/api';
import useAuthStore from '../../auth/store';
import {
  Calendar, CheckCircle, Sparkles, Award, ArrowRight, Briefcase, ChevronRight,
  MessageSquare, Users, Video, UserCircle, MapPin,
} from 'lucide-react';
import StatCard from '../../../components/ui/StatCard';
import Spinner from '../../../components/ui/Spinner';
import AvatarImage from '../../../components/ui/AvatarImage';
import BookModal from '../../mentorship/components/BookModal';
import { format, isToday, isTomorrow } from 'date-fns';

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

// "Today, 6:00 PM" / "Tomorrow, 6:00 PM" / "Mon, 7 Dec, 6:00 PM"
const formatWhen = (value) => {
  const d = new Date(value);
  const time = format(d, 'h:mm a');
  if (isToday(d)) return `Today, ${time}`;
  if (isTomorrow(d)) return `Tomorrow, ${time}`;
  return `${format(d, 'EEE, d MMM')}, ${time}`;
};

const cardClass = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5';
const linkClass = 'text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 inline-flex items-center gap-1 dark:hover:text-blue-300';
const chipClass = 'px-2 py-0.5 rounded-md text-[10px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300 border border-blue-200/50 dark:border-blue-500/20';

// A titled card with a "View all" link
function Section({ icon: Icon, title, to, className = '', children }) {
  return (
    <div className={`${cardClass} ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" /> {title}
        </h2>
        <Link to={to} className={linkClass}>View all <ArrowRight className="w-3 h-3" /></Link>
      </div>
      {children}
    </div>
  );
}

function Empty({ text, to, cta }) {
  return (
    <div className="text-center py-6">
      <p className="text-xs text-slate-500 dark:text-slate-400">{text}</p>
      {to && <Link to={to} className={`${linkClass} mt-2`}>{cta} <ArrowRight className="w-3 h-3" /></Link>}
    </div>
  );
}

export default function StudentDashboard() {
  const { user } = useAuthStore();
  const [summary, setSummary] = useState(null);
  const [matches, setMatches] = useState([]);
  const [events, setEvents] = useState([]);
  const [posts, setPosts] = useState([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bookingMentor, setBookingMentor] = useState(null);

  const loadSummary = useCallback(() =>
    userApi.getSummary().then(r => setSummary(r.data)).catch(() => setFailed(true)), []);

  useEffect(() => {
    Promise.all([
      loadSummary(),
      mentorApi.getMatches().then(r => setMatches(r.data.matches || [])).catch(() => {}),
      eventApi.getAll({ upcoming: true, limit: 3 }).then(r => setEvents(r.data.events || [])).catch(() => {}),
      forumApi.getPosts({ limit: 3 }).then(r => setPosts(r.data.posts || [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [loadSummary]);

  if (loading) return <Spinner full />;

  const next = summary?.nextSession;
  const completeness = summary?.profileCompleteness;
  const jobs = summary?.recommendedJobs || [];
  const stat = (key) => summary?.[key] ?? '—';

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">

      {/* ── Greeting ── */}
      <div className="relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden p-6 sm:p-8 flex items-center justify-between min-h-[130px]">
        <div className="absolute right-0 top-0 bottom-0 w-full sm:w-1/2 overflow-hidden pointer-events-none">
          <img
            src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?q=80&w=900&auto=format&fit=crop"
            alt="University Campus"
            className="w-full h-full object-cover object-right opacity-35 dark:opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/80 to-transparent dark:from-slate-900 dark:via-slate-900/80" />
        </div>
        <div className="relative z-10 max-w-xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {getGreeting()},{' '}
            <span className="text-blue-600 dark:text-blue-400">
              {user?.name?.split(' ')[0] || 'Student'}
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Connect, learn and grow with your alumni network.
          </p>
        </div>
      </div>

      {failed && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs px-4 py-3">
          Couldn&apos;t load your summary. Refresh the page to try again.
        </div>
      )}

      {/* ── Next session ── */}
      <div className={cardClass}>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
          <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Next session
        </h2>
        {next ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 flex items-center justify-center overflow-hidden flex-shrink-0 font-bold">
                <AvatarImage src={next.mentor?.avatar} name={next.mentor?.name} letters={2} />
              </div>
              <div className="min-w-0">
                <Link to={`/profile/${next.mentor?._id}`} className="text-sm font-bold text-slate-900 dark:text-white hover:text-blue-600 transition-colors dark:hover:text-blue-300">
                  {next.mentor?.name}
                </Link>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {next.mentor?.currentRole}{next.mentor?.currentCompany ? ` · ${next.mentor.currentCompany}` : ''}
                </p>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{next.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{formatWhen(next.scheduledAt)} · {next.duration} min</p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {next.meetLink ? (
                <a href={next.meetLink} target="_blank" rel="noopener noreferrer" className="btn-primary text-sm inline-flex items-center gap-1.5">
                  <Video className="w-4 h-4" /> Join
                </a>
              ) : (
                <span className="text-xs text-slate-400">Meeting link coming soon</span>
              )}
              <Link to="/sessions" className="btn-secondary text-sm">View all sessions</Link>
            </div>
          </div>
        ) : (
          <Empty text="No upcoming sessions" to="/mentors" cta="Find a mentor" />
        )}
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard icon={Calendar} value={stat('upcomingSessions')} label="Upcoming sessions" color="blue" />
        <StatCard icon={CheckCircle} value={stat('completedSessions')} label="Completed sessions" color="green" />
        <StatCard icon={Sparkles} value={stat('matchCount')} label="AI matches" color="indigo" />
        <StatCard icon={Award} value={stat('points')} label="Points" color="amber" />
      </div>

      {/* ── Profile completeness (only while incomplete) ── */}
      {completeness && completeness.percent < 100 && (
        <div className={cardClass}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Profile completeness
            </h2>
            <span className="text-sm font-extrabold text-slate-900 dark:text-white">{completeness.percent}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${completeness.percent}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400">Missing:</span>
              {completeness.missing.map(f => <span key={f} className={chipClass}>{f}</span>)}
            </div>
            <Link to="/profile/edit" className={linkClass}>Edit profile <ArrowRight className="w-3 h-3" /></Link>
          </div>
        </div>
      )}

      {/* ── Matches + jobs ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Section icon={Users} title="Top mentor matches" to="/mentors" className="lg:col-span-7">
          {matches.length === 0 ? (
            <Empty text="No matches above 70% yet. Add more skills and interests to your profile." to="/profile/edit" cta="Edit profile" />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {matches.slice(0, 3).map(m => (
                <div key={m.mentor._id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 flex items-center justify-center overflow-hidden flex-shrink-0 font-bold text-xs">
                    <AvatarImage src={m.mentor.avatar} name={m.mentor.name} letters={2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link to={`/profile/${m.mentor._id}`} className="text-sm font-bold text-slate-800 dark:text-slate-200 hover:text-blue-600 transition-colors truncate dark:hover:text-blue-300">
                        {m.mentor.name}
                      </Link>
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex-shrink-0">{m.matchScore}% match</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {m.mentor.currentRole}{m.mentor.currentCompany ? ` · ${m.mentor.currentCompany}` : ''}
                    </p>
                    {m.commonSkills?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {m.commonSkills.slice(0, 4).map(s => <span key={s} className={chipClass}>{s}</span>)}
                      </div>
                    )}
                  </div>
                  <button type="button" onClick={() => setBookingMentor(m.mentor)} className="btn-primary text-xs px-3 py-1.5 flex-shrink-0">
                    Book
                  </button>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section icon={Briefcase} title="Recommended jobs" to="/jobs" className="lg:col-span-5">
          {jobs.length === 0 ? (
            <Empty text="No jobs match your skills yet." to="/jobs" cta="Browse all jobs" />
          ) : (
            <div className="space-y-3">
              {jobs.map(job => (
                <Link key={job._id} to={`/jobs/${job._id}`}
                  className="block p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all group">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 transition-colors truncate">{job.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1 truncate">
                    {job.company}
                    {job.location && <><span>·</span><MapPin className="w-3 h-3 flex-shrink-0" />{job.location}</>}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {job.matchingSkills.map(s => <span key={s} className={chipClass}>{s}</span>)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* ── Events + discussions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Section icon={Calendar} title="Upcoming events" to="/events">
          {events.length === 0 ? (
            <Empty text="No upcoming events right now." to="/events" cta="Browse events" />
          ) : (
            <div className="space-y-3">
              {events.map(ev => {
                const d = new Date(ev.scheduledAt);
                return (
                  <Link key={ev._id} to={`/events/${ev._id}`}
                    className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all group">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex flex-col items-center justify-center flex-shrink-0 font-bold border border-blue-100 dark:border-blue-500/20">
                      <span className="text-[9px] uppercase tracking-wider leading-none text-blue-500 font-semibold dark:text-blue-400">{format(d, 'MMM')}</span>
                      <span className="text-sm font-extrabold leading-none mt-0.5">{format(d, 'd')}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-blue-600 transition-colors">{ev.title}</p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5 capitalize">{ev.type} · {format(d, 'h:mm a')}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                  </Link>
                );
              })}
            </div>
          )}
        </Section>

        <Section icon={MessageSquare} title="Recent discussions" to="/forum">
          {posts.length === 0 ? (
            <Empty text="No discussions yet." to="/forum" cta="Start one" />
          ) : (
            <div className="space-y-3">
              {posts.map(post => (
                <Link key={post._id} to={`/forum/${post._id}`}
                  className="block p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all group">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 transition-colors truncate">{post.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {post.author?.name} · <span className="capitalize">{post.category}</span> · {post.upvotes?.length || 0} upvotes · {format(new Date(post.createdAt), 'd MMM')}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </Section>
      </div>

      {bookingMentor && (
        <BookModal mentor={bookingMentor} onClose={() => { setBookingMentor(null); loadSummary(); }} />
      )}
    </div>
  );
}
