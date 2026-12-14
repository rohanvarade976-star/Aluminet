import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { matchesQuery, mentorsListArgs } from '../queries';
import BookModal from '../components/BookModal';
import {
  Search, Sparkles, MapPin, BookOpen, Users,
  GraduationCap, MessageSquare, Calendar, BadgeCheck, Briefcase,
} from 'lucide-react';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import useAuthStore from '../../auth/store';

function MentorCard({ mentor, matchScore, currentUserId, onBook }) {
  const navigate = useNavigate();

  const openProfile = () => navigate(`/profile/${mentor._id}`);
  const openChat = (e) => {
    e.stopPropagation();
    if (!currentUserId) return;
    const ids = [currentUserId, mentor._id].sort();
    navigate(`/chat/${ids[0]}_${ids[1]}`);
  };

  return (
    <article
      onClick={openProfile}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProfile(); } }}
      role="link"
      tabIndex={0}
      className="group relative flex flex-col h-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.05)] hover:shadow-[0_18px_38px_-12px_rgba(15,23,42,0.14)] dark:hover:shadow-[0_18px_38px_-12px_rgba(0,0,0,0.6)] hover:border-primary-300/80 dark:hover:border-primary-500/40 hover:-translate-y-1 transition-all duration-300 overflow-hidden cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-500 p-2.5 sm:p-3"
    >
      {/* Upper Portrait Stage (soft tinted showcase on PC, clean full-bleed on mobile) */}
      <div className="sm:bg-gradient-to-br sm:from-slate-50 sm:via-primary-50/50 sm:to-indigo-50/50 dark:sm:from-slate-800/80 dark:sm:via-slate-800/50 dark:sm:to-slate-900/60 sm:rounded-2xl sm:p-3 sm:border sm:border-slate-100 dark:sm:border-slate-800/90">
        {/* Top Meta Row */}
        <div className="flex items-center justify-between gap-1.5 px-1 sm:px-0.5 pt-0.5 pb-2.5 sm:pb-3">
          {mentor.graduationYear ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-slate-100 sm:bg-white/90 dark:bg-slate-800 sm:dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700 shadow-sm">
              <GraduationCap className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-primary-600 dark:text-primary-400" /> &apos;{String(mentor.graduationYear).slice(-2)}
            </span>
          ) : <span />}

          {matchScore && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-50 sm:bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30 shadow-sm tabular-nums">
              <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-500" /> {matchScore}%<span className="hidden sm:inline"> Match</span>
            </span>
          )}
        </div>

        {/* Centered Portrait Frame */}
        <div className="relative w-full aspect-square sm:w-36 sm:h-36 sm:mx-auto rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 ring-1 sm:ring-4 ring-slate-200/80 sm:ring-white dark:ring-slate-700/80 sm:dark:ring-slate-900 shadow-sm sm:shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)]">
          {mentor.avatar ? (
            <img
              src={mentor.avatar}
              alt={mentor.name}
              loading="lazy"
              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-primary-50 dark:bg-slate-800">
              <AvatarImage src={mentor.avatar} name={mentor.name} fallbackClassName="text-primary-700 font-bold text-2xl sm:text-3xl dark:text-primary-300" />
            </div>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="px-1 sm:px-2 pt-3 sm:pt-3.5 pb-1 flex flex-col flex-1 sm:text-center">
        {/* Name + Verified */}
        <div className="flex items-center sm:justify-center gap-1.5 min-w-0">
          <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors truncate">
            {mentor.name}
          </h3>
          {mentor.isVerified !== false && (
            <BadgeCheck className="w-4 h-4 text-primary-600 dark:text-primary-400 flex-shrink-0" title="Verified Alumni" />
          )}
        </div>

        {/* Role & Company */}
        {(mentor.currentRole || mentor.currentCompany) && (
          <p className="flex items-center sm:justify-center gap-1 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 mt-0.5 sm:mt-1 min-w-0">
            <Briefcase className="hidden sm:inline w-3 h-3 text-primary-500 flex-shrink-0" />
            <span className="truncate font-medium">{mentor.currentRole}</span>
            {mentor.currentCompany && (
              <span className="hidden sm:inline font-semibold text-primary-600 dark:text-primary-400 flex-shrink-0">@ {mentor.currentCompany}</span>
            )}
          </p>
        )}
        {mentor.currentCompany && (
          <p className="sm:hidden text-[11px] font-semibold text-primary-600 dark:text-primary-400 truncate">
            {mentor.currentCompany}
          </p>
        )}

        {/* Location */}
        {mentor.location && (
          <p className="hidden sm:flex items-center justify-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 mt-1 truncate">
            <MapPin className="w-3 h-3 flex-shrink-0" /> {mentor.location}
          </p>
        )}

        {/* Clean 2-Line Bio with subtle divider (desktop) */}
        {mentor.bio && (
          <p className="hidden sm:line-clamp-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-center">
            {mentor.bio}
          </p>
        )}

        {/* Action Footer */}
        <div className="flex items-center gap-1.5 sm:gap-2 mt-auto pt-3 sm:pt-3.5">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onBook(mentor); }}
            className="btn-primary btn-sm flex-1 rounded-xl h-8 sm:h-9 px-2 sm:px-3 text-[11px] sm:text-xs"
          >
            <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
            <span className="sm:hidden">Request</span>
            <span className="hidden sm:inline">Request Session</span>
          </button>
          <button
            type="button"
            onClick={openChat}
            title="Message"
            aria-label={`Message ${mentor.name}`}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-primary-50 hover:text-primary-600 hover:border-primary-200 dark:hover:bg-primary-500/15 dark:hover:border-primary-500/40 dark:hover:text-primary-400 flex items-center justify-center text-slate-500 transition-all flex-shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function FindMentor() {
  const [tab, setTab] = useState('ai');
  const [search, setSearch] = useState('');
  const [bookingMentor, setBookingMentor] = useState(null);
  const { user } = useAuthStore();

  const [term, setTerm] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const matchesQ = useQuery(matchesQuery());
  const mentorsList = usePagedList(...mentorsListArgs(term ? { search: term } : {}));
  const matches = matchesQ.data || [];
  const allMentors = mentorsList.items;
  const loading = tab === 'ai' ? matchesQ.isPending : mentorsList.loading;

  return (
    <PageContainer>
      <PageHeader
        icon={Users}
        title="Find Alumni"
        subtitle="Matched by your skills and career interests"
        actions={
          <Link to="/events" className="btn-secondary">
            Browse Events
          </Link>
        }
      />

      {/* Tabs */}
      <div className="flex gap-2 mb-6 bg-slate-100 p-1 rounded-xl w-fit dark:bg-slate-800">
        <button onClick={() => setTab('ai')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === 'ai' ? 'bg-white shadow-card text-primary-700 dark:bg-slate-900 dark:text-primary-300' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white'}`}>
          <Sparkles className="w-4 h-4" /> AI Matches {!matchesQ.isPending && matches.length > 0 && `(${matches.length})`}
        </button>
        <button onClick={() => setTab('all')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === 'all' ? 'bg-white shadow-card text-primary-700 dark:bg-slate-900 dark:text-primary-300' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white'}`}>
          <BookOpen className="w-4 h-4" /> All Alumni{!mentorsList.loading && !term && ` (${mentorsList.total})`}
        </button>
      </div>

      {tab === 'all' && (
        <div className="relative mb-5 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input className="input pl-10" placeholder="Search by name, company, role, or skill…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <div key={i} className="skeleton h-64 sm:h-80 rounded-3xl" />)}
        </div>
      ) : tab === 'ai' ? (
        matches.length === 0 ? (
          <div className="card p-12 text-center">
            <div className="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center mx-auto mb-4 dark:bg-primary-500/10">
              <Sparkles className="w-8 h-8 text-primary-400" />
            </div>
            <h3 className="font-bold text-slate-700 mb-2 dark:text-slate-200">No AI matches yet</h3>
            <p className="text-slate-400 text-sm">Add skills and interests to your profile to get matched with alumni.</p>
            <Link to="/profile/edit" className="btn-primary mt-5">Update Profile</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
            {matches.map(({ mentor, matchScore }) => (
              <MentorCard
                key={mentor._id}
                mentor={mentor}
                matchScore={matchScore}
                currentUserId={user?._id}
                onBook={setBookingMentor}
              />
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
          {allMentors.map(mentor => (
            <MentorCard
              key={mentor._id}
              mentor={mentor}
              currentUserId={user?._id}
              onBook={setBookingMentor}
            />
          ))}
          {allMentors.length === 0 && (
            <div className="col-span-full text-center py-12 text-slate-400">
              <Search className="w-10 h-10 mx-auto mb-3 text-slate-300" />
              <p>{term ? <>No alumni found for &quot;{term}&quot;</> : 'No alumni found'}</p>
            </div>
          )}
          {mentorsList.hasMore && (
            <div className="col-span-full">
              <LoadMore onClick={mentorsList.loadMore} loading={mentorsList.loadingMore} shown={allMentors.length} total={mentorsList.total} />
            </div>
          )}
        </div>
      )}

      {bookingMentor && <BookModal mentor={bookingMentor} onClose={() => setBookingMentor(null)} />}
    </PageContainer>
  );
}
