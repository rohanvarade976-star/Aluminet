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
import AvatarImage from '../../../components/ui/AvatarImage';
import BookModal from '../../mentorship/components/BookModal';
import { format, isToday, isTomorrow } from 'date-fns';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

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
const linkClass = 'text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 inline-flex items-center gap-1 dark:hover:text-primary-300';
const chipClass = 'px-2 py-0.5 rounded-md text-[10px] font-medium bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300 border border-primary-200/50 dark:border-primary-500/20';

// A titled card with a "View all" link
function Section({ icon: Icon, title, to, className = '', loading = false, children }) {
  return (
    <div className={`${cardClass} ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Icon className="w-4 h-4 text-primary-600 dark:text-primary-400" /> {title}
        </h2>
        <Link to={to} className={linkClass}>View all <ArrowRight className="w-3 h-3" /></Link>
      </div>
      {loading ? <div className="space-y-3"><div className="skeleton h-14 rounded-xl" /><div className="skeleton h-14 rounded-xl" /></div> : children}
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
  // each block shows its own skeleton until its data arrives; the page itself is on screen at once
  const [ready, setReady] = useState({});
  const done = (key) => () => setReady(r => ({ ...r, [key]: true }));
  const [bookingMentor, setBookingMentor] = useState(null);

  const loadSummary = useCallback(() =>
    userApi.getSummary().then(r => setSummary(r.data)).catch(() => setFailed(true)), []);

  useEffect(() => {
    loadSummary().finally(done('summary'));
    mentorApi.getMatches().then(r => setMatches(r.data.matches || [])).catch(() => {}).finally(done('matches'));
    eventApi.getAll({ upcoming: true, limit: 3 }).then(r => setEvents(r.data.events || [])).catch(() => {}).finally(done('events'));
    forumApi.getPosts({ limit: 3 }).then(r => setPosts(r.data.posts || [])).catch(() => {}).finally(done('posts'));
  }, [loadSummary]);

  const next = summary?.nextSession;
  const completeness = summary?.profileCompleteness;
  const jobs = summary?.recommendedJobs || [];
  const stat = (key) => summary?.[key] ?? '—';

  return (
    <PageContainer className="space-y-6">

      {/* ── Greeting ── */}
      <PageHeader className="!mb-0" title={<>{getGreeting()}, <span className="text-primary-600 dark:text-primary-400">{user?.name?.split(' ')[0] || 'Student'}</span></>} subtitle="Connect, learn and grow with your alumni network." />

      {failed && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs px-4 py-3">
          Couldn&apos;t load your summary. Refresh the page to try again.
        </div>
      )}

      {/* ── Next session ── */}
      <div className={cardClass}>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
          <Calendar className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Next session
        </h2>
        {!ready.summary ? (
          <div className="skeleton h-14 rounded-xl" />
        ) : next ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-12 h-12 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 flex items-center justify-center overflow-hidden flex-shrink-0 font-bold">
                <AvatarImage src={next.mentor?.avatar} name={next.mentor?.name} letters={2} />
              </div>
              <div className="min-w-0">
                <Link to={`/profile/${next.mentor?._id}`} className="text-sm font-bold text-slate-900 dark:text-white hover:text-primary-600 transition-colors dark:hover:text-primary-300">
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
                <a href={next.meetLink} target="_blank" rel="noopener noreferrer" className="btn-primary">
                  <Video className="w-4 h-4" /> Join
                </a>
              ) : (
                <span className="text-xs text-slate-400">Meeting link coming soon</span>
              )}
              <Link to="/sessions" className="btn-secondary">View all sessions</Link>
            </div>
          </div>
        ) : (
          <Empty text="No upcoming sessions" to="/mentors" cta="Find a mentor" />
        )}
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard icon={Calendar} value={stat('upcomingSessions')} label="Upcoming sessions" color="primary" />
        <StatCard icon={CheckCircle} value={stat('completedSessions')} label="Completed sessions" color="green" />
        <StatCard icon={Sparkles} value={stat('matchCount')} label="AI matches" color="ai" />
        <StatCard icon={Award} value={stat('points')} label="Points" color="amber" />
      </div>

      {/* ── Profile completeness (only while incomplete) ── */}
      {completeness && completeness.percent < 100 && (
        <div className={cardClass}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCircle className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Profile completeness
            </h2>
            <span className="text-sm font-extrabold text-slate-900 dark:text-white">{completeness.percent}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-primary-600 rounded-full transition-all" style={{ width: `${completeness.percent}%` }} />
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
        <Section icon={Users} title="Top mentor matches" to="/mentors" className="lg:col-span-7" loading={!ready.matches}>
          {matches.length === 0 ? (
            <Empty text="No matches above 70% yet. Add more skills and interests to your profile." to="/profile/edit" cta="Edit profile" />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {matches.slice(0, 3).map(m => (
                <div key={m.mentor._id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="w-10 h-10 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 flex items-center justify-center overflow-hidden flex-shrink-0 font-bold text-xs">
                    <AvatarImage src={m.mentor.avatar} name={m.mentor.name} letters={2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link to={`/profile/${m.mentor._id}`} className="text-sm font-bold text-slate-800 dark:text-slate-200 hover:text-primary-600 transition-colors truncate dark:hover:text-primary-300">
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
                  <button type="button" onClick={() => setBookingMentor(m.mentor)} className="btn-primary flex-shrink-0 btn-sm">
                    Book
                  </button>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section icon={Briefcase} title="Recommended jobs" to="/jobs" className="lg:col-span-5" loading={!ready.summary}>
          {jobs.length === 0 ? (
            <Empty text="No jobs match your skills yet." to="/jobs" cta="Browse all jobs" />
          ) : (
            <div className="space-y-3">
              {jobs.map(job => (
                <Link key={job._id} to={`/jobs/${job._id}`}
                  className="block p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all group">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-primary-600 transition-colors truncate">{job.title}</p>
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
        <Section icon={Calendar} title="Upcoming events" to="/events" loading={!ready.events}>
          {events.length === 0 ? (
            <Empty text="No upcoming events right now." to="/events" cta="Browse events" />
          ) : (
            <div className="space-y-3">
              {events.map(ev => {
                const d = new Date(ev.scheduledAt);
                return (
                  <Link key={ev._id} to={`/events/${ev._id}`}
                    className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all group">
                    <div className="w-11 h-11 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex flex-col items-center justify-center flex-shrink-0 font-bold border border-primary-100 dark:border-primary-500/20">
                      <span className="text-[9px] uppercase tracking-wider leading-none text-primary-500 font-semibold dark:text-primary-400">{format(d, 'MMM')}</span>
                      <span className="text-sm font-extrabold leading-none mt-0.5">{format(d, 'd')}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-primary-600 transition-colors">{ev.title}</p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5 capitalize">{ev.type} · {format(d, 'h:mm a')}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                  </Link>
                );
              })}
            </div>
          )}
        </Section>

        <Section icon={MessageSquare} title="Recent discussions" to="/forum" loading={!ready.posts}>
          {posts.length === 0 ? (
            <Empty text="No discussions yet." to="/forum" cta="Start one" />
          ) : (
            <div className="space-y-3">
              {posts.map(post => (
                <Link key={post._id} to={`/forum/${post._id}`}
                  className="block p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all group">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-primary-600 transition-colors truncate">{post.title}</p>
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
    </PageContainer>
  );
}
