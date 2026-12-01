import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { jobRecsQuery } from '../queries';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import EmptyState from '../../../components/ui/EmptyState';
import { Briefcase, Building, MapPin, Star, RefreshCw, ArrowUpRight, Info, Lightbulb } from 'lucide-react';
import { Link } from 'react-router-dom';
import useAuthStore from '../../auth/store';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

// One AI suggestion. A section with nothing to show (no skills, companies or salary) is left out, never shown empty.
function AiJobCard({ job, mySkills, index }) {
  const skills = job.skills || [];
  const companies = job.companies || [];
  return (
    <div className="card-hover p-5 animate-fade-in" style={{ animationDelay: `${index * 0.06}s` }}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0 pr-3">
          <h3 className="font-bold text-slate-900 text-base dark:text-white">{job.title}</h3>
          {job.description && <p className="text-slate-500 text-sm mt-0.5 dark:text-slate-400">{job.description}</p>}
        </div>
        <div className="flex items-center gap-1 bg-ai-50 border border-ai-100 px-2.5 py-1.5 rounded-full flex-shrink-0 dark:bg-ai-500/10 dark:border-ai-500/30">
          <Star className="w-3.5 h-3.5 text-ai-600 fill-ai-600 dark:text-ai-400" />
          <span className="text-xs font-bold text-ai-700 dark:text-ai-300">{job.match}%</span>
        </div>
      </div>

      <div className="w-full bg-slate-100 rounded-full h-1.5 mb-4 dark:bg-slate-800">
        <div className="bg-ai-500 h-1.5 rounded-full" style={{ width: `${job.match}%` }} />
      </div>

      <div className="space-y-3">
        {skills.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Required Skills</p>
            <div className="flex flex-wrap gap-1.5">
              {skills.map(s => (
                <span key={s} className={`badge text-xs ${mySkills.has(s.toLowerCase()) ? 'badge-success' : 'badge-gray'}`}>{s}</span>
              ))}
            </div>
          </div>
        )}
        {(companies.length > 0 || job.avgSalary) && (
          <div className="flex items-end justify-between gap-3">
            {companies.length > 0 && (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Top Companies</p>
                <div className="flex gap-1.5 flex-wrap">
                  {companies.map(c => <span key={c} className="badge-gray">{c}</span>)}
                </div>
              </div>
            )}
            {job.avgSalary && (
              <div className="text-right flex-shrink-0 ml-auto">
                <p className="text-xs text-slate-400">Avg Salary</p>
                <p className="text-sm font-bold text-success-700 dark:text-success-300">{job.avgSalary}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// One real job from our own board (shown when the AI is unavailable)
function BoardJobCard({ job }) {
  return (
    <Link to={`/jobs/${job._id}`} className="card-hover p-5 block group">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <h3 className="font-bold text-slate-900 text-base dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">{job.title}</h3>
          <p className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            <Building className="w-3.5 h-3.5" /> {job.company}
            {job.location && <><span>·</span><MapPin className="w-3.5 h-3.5" /> {job.location}</>}
          </p>
        </div>
        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-primary-600 flex-shrink-0 transition-colors" />
      </div>
      {job.matchingSkills?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Matches your skills</p>
          <div className="flex flex-wrap gap-1.5">
            {job.matchingSkills.map(s => <span key={s} className="badge badge-success text-xs">{s}</span>)}
          </div>
        </div>
      )}
      {job.salary && <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">{job.salary}</p>}
    </Link>
  );
}

export default function JobRecommendations() {
  const { user } = useAuthStore();

  // An AI answer is kept for 10 minutes (each one costs an AI call). The "AI unavailable" answer is not kept.
  const recs = useQuery(jobRecsQuery());
  const data = recs.data;
  const refreshing = recs.isFetching && !recs.isPending;
  const retry = () => recs.refetch();

  // The server's own words when it refuses (for example the per-user AI limit: "wait 30 seconds"): shown as a toast
  const errorText = recs.isError ? (recs.error?.response?.data?.error || 'Could not load recommendations. Please try again.') : '';
  useEffect(() => { if (errorText) toast.error(errorText); }, [errorText, recs.errorUpdatedAt]);

  if (recs.isPending) return <PageSkeleton />;

  const mySkills = new Set((user?.skills || []).map(s => s.toLowerCase()));
  const aiJobs = data?.jobs || [];
  const boardJobs = data?.boardJobs || [];
  const unavailable = !recs.isError && !!data?.unavailable;

  return (
    <PageContainer>
      <PageHeader icon={Briefcase} iconTone="ai" title="AI Job Recommendations" subtitle="Personalized roles based on your profile and skills"
        actions={!unavailable && !recs.isError && (
          <button onClick={retry} disabled={refreshing} className="btn-secondary">
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
        )} />

      {(!user?.skills?.length) && (
        <div className="card p-5 mb-6 border-l-4 border-warning-500 bg-warning-50/50">
          <p className="font-semibold text-warning-800 flex items-center gap-1.5"><Lightbulb className="w-4 h-4" /> Add skills for better matches</p>
          <p className="text-warning-700 text-sm mt-1">Update your profile with skills and interests to get personalized job suggestions.</p>
          <Link to="/profile/edit" className="btn-primary mt-3">Update Profile</Link>
        </div>
      )}

      {recs.isError ? (
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-warning-500">
          <p className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
            <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-warning-600" /> {errorText}
          </p>
          <button onClick={retry} disabled={refreshing} className="btn-secondary btn-sm">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Try again
          </button>
        </div>
      ) : unavailable ? (
        <>
          <div className="card p-4 mb-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-primary-500">
            <p className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
              <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-primary-600 dark:text-primary-400" />
              AI suggestions are unavailable right now; showing jobs matching your skills.
            </p>
            <button onClick={retry} disabled={refreshing} className="btn-secondary btn-sm">
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Retry
            </button>
          </div>
          {boardJobs.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-4">
              {boardJobs.map(job => <BoardJobCard key={job._id} job={job} />)}
            </div>
          ) : (
            <EmptyState icon={Briefcase} title="No matching jobs on the board yet"
              description="Add skills to your profile, or browse every open job."
              actionLabel="Browse all jobs" actionTo="/jobs" />
          )}
        </>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {aiJobs.map((job, i) => <AiJobCard key={`${job.title}-${i}`} job={job} mySkills={mySkills} index={i} />)}
        </div>
      )}
    </PageContainer>
  );
}
