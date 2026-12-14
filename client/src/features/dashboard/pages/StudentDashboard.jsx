import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { upcomingEventsQuery } from '../../events/queries';
import { recentPostsQuery } from '../../forum/queries';
import { summaryQuery } from '../../profile/queries';
import { qk } from '../../../lib/queryKeys';
import useAuthStore from '../../auth/store';
import {
  Calendar, CheckCircle, Sparkles, Award, ArrowRight, Briefcase, ChevronRight,
  MessageSquare, Users, Video, UserCircle, MapPin, ThumbsUp,
} from 'lucide-react';
import StatCard from '../../../components/ui/StatCard';
import AvatarImage from '../../../components/ui/AvatarImage';
import { canJoinSession } from '../../mentorship/sessionTime';
import BookModal from '../../mentorship/components/BookModal';
import { format, isToday, isTomorrow } from 'date-fns';
import PageContainer from '../../../components/ui/PageContainer';

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const formatWhen = (value) => {
  if (!value) return 'Time TBD';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Time TBD';
  const time = format(d, 'h:mm a');
  if (isToday(d)) return `Today, ${time}`;
  if (isTomorrow(d)) return `Tomorrow, ${time}`;
  return `${format(d, 'EEE, d MMM')}, ${time}`;
};

const linkClass = 'text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 inline-flex items-center gap-1 dark:hover:text-primary-300 transition-colors';
const chipClass = 'px-2 py-0.5 rounded-md text-[11px] font-medium bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300 border border-primary-200/60 dark:border-primary-500/20';

function Section({ icon: Icon, title, to, className = '', loading = false, children }) {
  return (
    <section className={`card p-5 flex flex-col ${className}`}>
      <div className="card-section-header">
        <h2 className="card-section-title">
          <span className="w-7 h-7 rounded-lg bg-primary-50 dark:bg-primary-500/15 text-primary-600 dark:text-primary-400 flex items-center justify-center flex-shrink-0">
            <Icon className="w-4 h-4" />
          </span>
          {title}
        </h2>
        <Link to={to} className={linkClass}>View all <ArrowRight className="w-3 h-3" /></Link>
      </div>
      {loading ? (
        <div className="space-y-3">
          <div className="skeleton h-14 rounded-xl" />
          <div className="skeleton h-14 rounded-xl" />
        </div>
      ) : children}
    </section>
  );
}

function Empty({ text, to, cta }) {
  return (
    <div className="text-center py-7 px-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-200 dark:border-slate-800">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{text}</p>
      {to && <Link to={to} className={`${linkClass} mt-2`}>{cta} <ArrowRight className="w-3 h-3" /></Link>}
    </div>
  );
}

export default function StudentDashboard() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [bookingMentor, setBookingMentor] = useState(null);

  const summaryQ = useQuery(summaryQuery());
  const eventsQ = useQuery(upcomingEventsQuery(3));
  const postsQ = useQuery(recentPostsQuery(3));
  const summary = summaryQ.data;
  const events = eventsQ.data || [];
  const posts = postsQ.data || [];
  const failed = summaryQ.isError && !summary;
  const ready = { summary: !summaryQ.isPending, events: !eventsQ.isPending, posts: !postsQ.isPending };

  const matches = summary?.topMatches || [];
  const next = summary?.nextSession;
  const completeness = summary?.profileCompleteness;
  const jobs = summary?.recommendedJobs || [];
  const stat = (key) => summary?.[key] ?? '—';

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
            {getGreeting()}, <span className="text-primary-600 dark:text-primary-400">{user?.name?.split(' ')[0] || 'Student'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Your mentorship sessions, alumni matches, and campus updates.
          </p>
        </div>
        <div className="relative z-10 flex items-center gap-2.5 flex-shrink-0">
          <Link to="/mentors" className="btn-primary">
            <Sparkles className="w-4 h-4" /> Find Alumni
          </Link>
        </div>
      </div>

      {failed && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs px-4 py-3">
          Couldn&apos;t load your summary. Refresh the page to try again.
        </div>
      )}

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <StatCard
          icon={Calendar}
          value={stat('upcomingSessions')}
          label="Upcoming Sessions"
          subtitle="Confirmed 1-on-1 calls"
          color="primary"
          to="/sessions"
        />
        <StatCard
          icon={CheckCircle}
          value={stat('completedSessions')}
          label="Completed"
          subtitle="Mentorship sessions done"
          color="green"
          to="/sessions"
        />
        <StatCard
          icon={Sparkles}
          value={stat('matchCount')}
          label="Alumni Matches"
          subtitle="70%+ skill & interest fit"
          color="ai"
          to="/mentors"
        />
        <StatCard
          icon={Award}
          value={stat('points')}
          label="Activity Points"
          subtitle="Earned across AlumiNet"
          color="amber"
          to="/achievements"
        />
      </div>

      {/* ── Next session + Profile completeness ── */}
      <div className={`grid grid-cols-1 ${completeness && completeness.percent < 100 ? 'lg:grid-cols-12' : ''} gap-5`}>
        <section className={`card p-5 ${completeness && completeness.percent < 100 ? 'lg:col-span-7' : ''}`}>
          <div className="card-section-header">
            <h2 className="card-section-title">
              <span className="w-7 h-7 rounded-lg bg-primary-50 dark:bg-primary-500/15 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </span>
              Next Session
            </h2>
            {next && <Link to="/sessions" className={linkClass}>All sessions <ArrowRight className="w-3 h-3" /></Link>}
          </div>
          {!ready.summary ? (
            <div className="skeleton h-16 rounded-xl" />
          ) : next ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-11 h-11 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 flex items-center justify-center overflow-hidden flex-shrink-0 font-bold">
                  <AvatarImage src={next.mentor?.avatar} name={next.mentor?.name} letters={2} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{next.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    with <Link to={`/profile/${next.mentor?._id}`} className="font-semibold text-slate-700 dark:text-slate-200 hover:text-primary-600">{next.mentor?.name}</Link> · {formatWhen(next.scheduledAt)} ({next.duration}m)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {next.meetLink ? (
                  <a
                    href={next.meetLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={canJoinSession({ ...next, status: 'confirmed' }) ? 'btn-primary btn-sm' : 'btn-secondary btn-sm !text-primary-600 dark:!text-primary-400'}
                  >
                    <Video className="w-3.5 h-3.5" /> {canJoinSession({ ...next, status: 'confirmed' }) ? 'Join Call' : 'Meet Link'}
                  </a>
                ) : (
                  <Link to="/sessions" className="btn-secondary btn-sm">Details</Link>
                )}
              </div>
            </div>
          ) : (
            <Empty text="No upcoming sessions scheduled." to="/mentors" cta="Request a session" />
          )}
        </section>

        {completeness && completeness.percent < 100 && (
          <section className="card p-5 lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="card-section-title">
                  <span className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <UserCircle className="w-4 h-4" />
                  </span>
                  Profile Strength
                </h2>
                <span className="text-sm font-extrabold text-primary-600 dark:text-primary-400 tabular-nums">{completeness.percent}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-primary-600 to-primary-400 rounded-full transition-all duration-500" style={{ width: `${completeness.percent}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {completeness.missing.slice(0, 3).map(f => <span key={f} className="badge-gray text-[11px]">+ {f}</span>)}
              </div>
              <Link to="/profile/edit" className={linkClass}>Complete <ArrowRight className="w-3 h-3" /></Link>
            </div>
          </section>
        )}
      </div>

      {/* ── Matches + Jobs ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Section icon={Users} title="Top Alumni Matches" to="/mentors" className="lg:col-span-7" loading={!ready.summary}>
          {matches.length === 0 ? (
            <Empty text="Add skills and interests to unlock alumni matches above 70%." to="/profile/edit" cta="Update profile" />
          ) : (
            <div className="space-y-2.5">
              {matches.slice(0, 3).map(m => (
                <div key={m.mentor._id} className="flex items-center gap-3.5 p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 hover:border-primary-200/80 dark:hover:border-primary-500/30 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-all">
                  <div className="w-11 h-11 rounded-xl bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 flex items-center justify-center overflow-hidden flex-shrink-0 font-bold text-xs">
                    <AvatarImage src={m.mentor.avatar} name={m.mentor.name} letters={2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link to={`/profile/${m.mentor._id}`} className="text-sm font-bold text-slate-900 dark:text-white hover:text-primary-600 transition-colors truncate dark:hover:text-primary-300">
                        {m.mentor.name}
                      </Link>
                      <span className="badge-success text-[11px] px-2 py-0">{m.matchScore}%</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {m.mentor.currentRole}{m.mentor.currentCompany ? ` · ${m.mentor.currentCompany}` : ''}
                    </p>
                    {m.commonSkills?.length > 0 && (
                      <div className="hidden sm:flex flex-wrap gap-1 mt-1.5">
                        {m.commonSkills.slice(0, 3).map(s => <span key={s} className={chipClass}>{s}</span>)}
                      </div>
                    )}
                  </div>
                  <button type="button" onClick={() => setBookingMentor(m.mentor)} className="btn-primary flex-shrink-0 btn-sm">
                    Request
                  </button>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section icon={Briefcase} title="Recommended Jobs" to="/jobs" className="lg:col-span-5" loading={!ready.summary}>
          {jobs.length === 0 ? (
            <Empty text="No matching roles posted yet." to="/jobs" cta="Explore job board" />
          ) : (
            <div className="space-y-2.5">
              {jobs.slice(0, 3).map(job => (
                <Link key={job._id} to={`/jobs/${job._id}`}
                  className="block p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 hover:border-primary-200/80 dark:hover:border-primary-500/30 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-all group">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-primary-600 transition-colors truncate">{job.title}</p>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-primary-500 flex-shrink-0 mt-0.5 transition-colors" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{job.company}</span>
                    {job.location && <><span>·</span><MapPin className="w-3 h-3 flex-shrink-0" />{job.location}</>}
                  </p>
                  {job.matchingSkills?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {job.matchingSkills.slice(0, 3).map(s => <span key={s} className={chipClass}>{s}</span>)}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* ── Events + Discussions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Section icon={Calendar} title="Upcoming Events" to="/events" loading={!ready.events}>
          {events.length === 0 ? (
            <Empty text="No upcoming events right now." to="/events" cta="Browse events" />
          ) : (
            <div className="space-y-2.5">
              {events.map(ev => {
                const d = new Date(ev.scheduledAt);
                return (
                  <Link key={ev._id} to={`/events/${ev._id}`}
                    className="flex items-center gap-3.5 p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 hover:border-primary-200/80 dark:hover:border-primary-500/30 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-all group">
                    <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-500/15 text-primary-600 dark:text-primary-400 flex flex-col items-center justify-center flex-shrink-0 font-bold border border-primary-100 dark:border-primary-500/20">
                      <span className="text-[10px] uppercase tracking-wider leading-none font-semibold">{format(d, 'MMM')}</span>
                      <span className="text-base font-extrabold leading-none mt-0.5 tabular-nums">{format(d, 'd')}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-primary-600 transition-colors">{ev.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 capitalize">{ev.type} · {format(d, 'h:mm a')}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-primary-500 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                  </Link>
                );
              })}
            </div>
          )}
        </Section>

        <Section icon={MessageSquare} title="Recent Discussions" to="/forum" loading={!ready.posts}>
          {posts.length === 0 ? (
            <Empty text="No discussions yet." to="/forum" cta="Start a thread" />
          ) : (
            <div className="space-y-2.5">
              {posts.map(post => (
                <Link key={post._id} to={`/forum/${post._id}`}
                  className="block p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 hover:border-primary-200/80 dark:hover:border-primary-500/30 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-all group">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-primary-600 transition-colors truncate">{post.title}</p>
                    <span className="badge-gray text-[10px] capitalize flex-shrink-0">{post.category}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    <span className="truncate font-medium">{post.author?.name}</span>
                    <span className="inline-flex items-center gap-1 flex-shrink-0"><ThumbsUp className="w-3 h-3" /> {post.upvotes?.length || 0}</span>
                    <span className="ml-auto flex-shrink-0">{format(new Date(post.createdAt), 'd MMM')}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Section>
      </div>

      {bookingMentor && (
        <BookModal mentor={bookingMentor} onClose={() => { setBookingMentor(null); queryClient.invalidateQueries({ queryKey: qk.me.summary() }); }} />
      )}
    </PageContainer>
  );
}
