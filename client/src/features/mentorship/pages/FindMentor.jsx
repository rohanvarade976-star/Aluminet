import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { matchesQuery, mentorsListArgs } from '../queries';
import BookModal from '../components/BookModal';
import { Star, Search, Sparkles, MapPin, Briefcase, BookOpen, Users } from 'lucide-react';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';

function MentorCard({ mentor, matchScore, commonSkills, onBook }) {
  return (
    <div className="card p-5 hover:shadow-card-hover hover:border-slate-200 transition-all duration-200 dark:hover:border-slate-700">
      <div className="flex items-start gap-4">
        <div className="w-14 h-14 rounded-2xl bg-primary-50 flex items-center justify-center overflow-hidden flex-shrink-0 ring-2 ring-primary-100 dark:bg-primary-500/10">
          <AvatarImage src={mentor.avatar} name={mentor.name} fallbackClassName="text-primary-700 font-bold text-xl dark:text-primary-300" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Link to={`/profile/${mentor._id}`} className="font-bold text-slate-900 hover:text-primary-600 transition-colors dark:text-white dark:hover:text-primary-300">{mentor.name}</Link>
              {matchScore && (
                <div className="flex items-center gap-1 mt-0.5">
                  <Star className="w-3 h-3 text-amber-500 fill-amber-500 dark:text-amber-400" />
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400">{matchScore}% match</span>
                </div>
              )}
            </div>
          </div>
          {(mentor.currentRole || mentor.currentCompany) && (
            <p className="flex items-center gap-1.5 text-sm text-slate-500 mt-1 dark:text-slate-400">
              <Briefcase className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              <span className="truncate">{mentor.currentRole}{mentor.currentCompany && ` @ ${mentor.currentCompany}`}</span>
            </p>
          )}
          {mentor.location && (
            <p className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
              <MapPin className="w-3 h-3" /> {mentor.location}
            </p>
          )}
          {mentor.bio && <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 line-clamp-2 leading-relaxed">{mentor.bio}</p>}
          {mentor.skills?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {mentor.skills.slice(0,5).map(s => (
                <span key={s} className={`badge text-xs ${commonSkills?.includes(s) ? 'badge-primary' : 'badge-gray'}`}>{s}</span>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex gap-2 mt-4 pt-4 border-t border-slate-50">
        <Link to={`/profile/${mentor._id}`} className="btn-secondary flex-1">View Profile</Link>
        <button onClick={() => onBook(mentor)} className="btn-primary flex-1">Book Session</button>
      </div>
    </div>
  );
}

export default function FindMentor() {
  const [tab, setTab] = useState('ai');
  const [search, setSearch] = useState('');
  const [bookingMentor, setBookingMentor] = useState(null);

  // Both tabs are cached queries, each with its own loading state; the "All" tab loads 12 at a time
  const matchesQ = useQuery(matchesQuery());
  const mentorsList = usePagedList(...mentorsListArgs());
  const matches = matchesQ.data || [];
  const allMentors = mentorsList.items;
  const loading = tab === 'ai' ? matchesQ.isPending : mentorsList.loading;

  const filtered = allMentors.filter(m =>
    !search ||
    m.name?.toLowerCase().includes(search.toLowerCase()) ||
    m.skills?.some(s => s.toLowerCase().includes(search.toLowerCase())) ||
    m.currentRole?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <PageContainer>
      <PageHeader icon={Users} title="Find an Alumni" subtitle="Connect with experienced alumni who can guide your career" />

      {/* Tabs */}
      <div className="flex gap-2 mb-6 bg-slate-100 p-1 rounded-xl w-fit dark:bg-slate-800">
        <button onClick={() => setTab('ai')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === 'ai' ? 'bg-white shadow-card text-primary-700 dark:bg-slate-900 dark:text-primary-300' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white'}`}>
          <Sparkles className="w-4 h-4" /> AI Matches {!matchesQ.isPending && matches.length > 0 && `(${matches.length})`}
        </button>
        <button onClick={() => setTab('all')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === 'all' ? 'bg-white shadow-card text-primary-700 dark:bg-slate-900 dark:text-primary-300' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white'}`}>
          <BookOpen className="w-4 h-4" /> All Alumni{!mentorsList.loading && ` (${mentorsList.total})`}
        </button>
      </div>

      {tab === 'all' && (
        <div className="relative mb-5 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input className="input pl-10" placeholder="Search by name, skill, or role…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="skeleton h-56 rounded-2xl" />)}
        </div>
      ) : tab === 'ai' ? (
        matches.length === 0 ? (
          <div className="card p-12 text-center">
            <div className="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center mx-auto mb-4 dark:bg-primary-500/10">
              <Sparkles className="w-8 h-8 text-primary-400" />
            </div>
            <h3 className="font-bold text-slate-700 mb-2 dark:text-slate-200">No AI matches yet</h3>
            <p className="text-slate-400 text-sm">Add skills and interests to your profile to get matched with the perfect alumni</p>
            <Link to="/profile/edit" className="btn-primary mt-5">Update My Profile</Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {matches.map(({ mentor, matchScore, commonSkills }) => (
              <MentorCard key={mentor._id} mentor={mentor} matchScore={matchScore} commonSkills={commonSkills} onBook={setBookingMentor} />
            ))}
          </div>
        )
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(mentor => (
            <MentorCard key={mentor._id} mentor={mentor} onBook={setBookingMentor} />
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full text-center py-12 text-slate-400">
              <Search className="w-10 h-10 mx-auto mb-3 text-slate-300" />
              <p>No alumni found for &quot;{search}&quot;</p>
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
