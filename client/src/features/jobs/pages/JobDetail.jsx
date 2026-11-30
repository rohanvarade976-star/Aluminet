import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '../../../lib/queryKeys';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Briefcase, Building, MapPin, Clock, Star, Calendar, ExternalLink, Mail,
  Bookmark, BookmarkCheck, Trash2, Users, Linkedin, CheckCircle2,
} from 'lucide-react';
import { format, formatDistanceToNow, isPast } from 'date-fns';
import toast from 'react-hot-toast';
import { jobsApi } from '../api';
import useAuthStore from '../../auth/store';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import EmptyState from '../../../components/ui/EmptyState';
import AvatarImage from '../../../components/ui/AvatarImage';
import { ROLES } from '../../../constants/roles';
import PageContainer from '../../../components/ui/PageContainer';

const TYPE_COLORS = {
  'full-time':  'badge-primary',
  'internship': 'bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300',
  'part-time':  'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  'contract':   'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300',
  'freelance':  'bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300',
};
const LEVEL_COLORS = {
  fresher: 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300',
  junior:  'bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300',
  mid:     'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300',
  senior:  'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300',
};

function Section({ title, children }) {
  return (
    <section className="mb-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">{title}</h2>
      {children}
    </section>
  );
}

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Cached per job: coming back shows the last data at once and refreshes it quietly
  const { data: job, isPending: loading, isError: notFound } = useQuery({
    queryKey: qk.jobs.detail(id),
    queryFn: () => jobsApi.getOne(id).then(r => r.data.job),
  });
  const patchJob = (patch) => queryClient.setQueryData(qk.jobs.detail(id), j => j && ({ ...j, ...patch }));
  const refreshJobs = () => queryClient.invalidateQueries({ queryKey: qk.jobs.all() });

  const applyMutation = useMutation({
    mutationFn: () => jobsApi.apply(id).then(r => r.data),
    onSuccess: (data) => {
      patchJob({ applied: data.applied, applicantCount: data.count });
      toast.success(data.applied ? 'Application registered!' : 'Application withdrawn');
      refreshJobs(); // the board shows the same counts
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Something went wrong'),
  });
  const saveMutation = useMutation({
    mutationFn: () => jobsApi.save(id).then(r => r.data),
    onSuccess: (data) => {
      patchJob({ savedByMe: data.saved });
      toast.success(data.saved ? 'Job saved!' : 'Removed from saved');
      refreshJobs();
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Something went wrong'),
  });
  const deleteMutation = useMutation({
    mutationFn: () => jobsApi.delete(id),
    onSuccess: () => {
      toast.success('Job deleted');
      queryClient.removeQueries({ queryKey: qk.jobs.detail(id) });
      refreshJobs();
      queryClient.invalidateQueries({ queryKey: qk.me.summary() }); // it may have been a recommendation
      navigate('/jobs', { replace: true });
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Could not delete the job'),
  });
  const busy = applyMutation.isPending;

  if (loading) return <PageSkeleton />;
  if (notFound || !job) {
    return (
      <PageContainer>
        <EmptyState icon={Briefcase} title="Job not found" description="It may have been removed, or the link is wrong."
          actionLabel="Back to jobs" actionTo="/jobs" />
      </PageContainer>
    );
  }

  const canApply = user?.role === ROLES.STUDENT;
  const isOwner = job.postedBy?._id === user?._id;
  const canDelete = isOwner || user?.role === ROLES.ADMIN;
  const deadline = job.deadline ? new Date(job.deadline) : null;
  const closed = !!deadline && isPast(deadline);
  const mySkills = new Set((user?.skills || []).map(s => s.toLowerCase()));

  const toggleApply = () => applyMutation.mutate();
  const toggleSave = () => saveMutation.mutate();
  const remove = () => {
    if (!window.confirm('Delete this job posting? This cannot be undone.')) return;
    deleteMutation.mutate();
  };

  return (
    <PageContainer>
      <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white mb-5">
        <ArrowLeft className="w-4 h-4" /> All jobs
      </Link>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main column */}
        <div className="lg:col-span-2 card p-6 sm:p-8">
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <span className={`badge capitalize ${TYPE_COLORS[job.type] || 'badge-gray'}`}>{job.type}</span>
            <span className={`badge capitalize ${LEVEL_COLORS[job.experienceLevel] || 'badge-gray'}`}>{job.experienceLevel}</span>
            {job.department && <span className="badge badge-gray">{job.department}</span>}
            {!job.isActive && <span className="badge badge-danger">Closed</span>}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">{job.title}</h1>
          <p className="flex items-center gap-1.5 text-base text-slate-600 dark:text-slate-300 mt-1.5">
            <Building className="w-4 h-4 text-slate-400" /> {job.company}
          </p>

          <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4 mb-7 text-sm text-slate-500 dark:text-slate-400">
            {job.location && <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" />{job.location}</span>}
            {job.salary && <span className="flex items-center gap-1.5"><Star className="w-4 h-4 text-amber-500 dark:text-amber-400" />{job.salary}</span>}
            <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" />Posted {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}</span>
            {deadline && (
              <span className={`flex items-center gap-1.5 ${closed ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}`}>
                <Calendar className="w-4 h-4" />{closed ? 'Closed on' : 'Apply by'} {format(deadline, 'd MMM yyyy')}
              </span>
            )}
            <span className="flex items-center gap-1.5"><Users className="w-4 h-4" />{job.applicantCount} applicant{job.applicantCount === 1 ? '' : 's'}</span>
          </div>

          <Section title="About the role">
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">{job.description}</p>
          </Section>

          {job.requirements?.length > 0 && (
            <Section title="Requirements">
              <ul className="space-y-2">
                {job.requirements.map((req, i) => (
                  <li key={i} className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
                    <CheckCircle2 className="w-4 h-4 mt-1 text-primary-600 dark:text-primary-400 flex-shrink-0" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {job.skills?.length > 0 && (
            <Section title="Skills">
              <div className="flex flex-wrap gap-2">
                {job.skills.map(s => (
                  <span key={s} className={`badge ${mySkills.has(s.toLowerCase()) ? 'badge-success' : 'badge-gray'}`}>{s}</span>
                ))}
              </div>
              {canApply && <p className="text-xs text-slate-400 mt-2">Skills you already list on your profile are highlighted.</p>}
            </Section>
          )}

          {/* Applicants: the API only sends this list to the poster and admins */}
          {job.applicants && (
            <Section title={`Applicants (${job.applicants.length})`}>
              {job.applicants.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">No applications yet.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2">
                  {job.applicants.map(a => (
                    <Link key={a._id} to={`/profile/${a._id}`}
                      className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <div className="w-9 h-9 rounded-full bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                        <AvatarImage src={a.avatar} name={a.name} fallbackClassName="text-primary-700 dark:text-primary-300 font-bold text-xs" />
                      </div>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">{a.name}</span>
                        {(a.department || a.graduationYear) && (
                          <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                            {[a.department, a.graduationYear && `Class of ${a.graduationYear}`].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Section>
          )}
        </div>

        {/* Side column */}
        <aside className="space-y-5">
          <div className="card p-5 space-y-3">
            {canApply && (
              <>
                {job.applyLink && (
                  <a href={job.applyLink} target="_blank" rel="noreferrer" className="btn-secondary w-full justify-center">
                    <ExternalLink className="w-4 h-4" /> Apply on company site
                  </a>
                )}
                {job.applyEmail && (
                  <a href={`mailto:${job.applyEmail}`} className="btn-secondary w-full justify-center">
                    <Mail className="w-4 h-4" /> Email {job.applyEmail}
                  </a>
                )}
                <button type="button" onClick={toggleApply} disabled={busy}
                  className={`w-full py-2.5 rounded-xl font-semibold text-sm transition-all border disabled:opacity-60 ${
                    job.applied
                      ? 'bg-success-50 text-success-700 border-success-200 dark:bg-success-500/10 dark:text-success-300 dark:border-success-500/30'
                      : 'btn-primary'}`}>
                  {job.applied ? '✓ Applied (click to withdraw)' : 'Apply Now'}
                </button>
              </>
            )}
            <button type="button" onClick={toggleSave} className="btn-secondary w-full justify-center">
              {job.savedByMe
                ? <><BookmarkCheck className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Saved</>
                : <><Bookmark className="w-4 h-4" /> Save job</>}
            </button>
            {!canApply && !canDelete && (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">Only students can apply to jobs.</p>
            )}
            {canDelete && (
              <button type="button" onClick={remove}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors">
                <Trash2 className="w-4 h-4" /> Delete posting
              </button>
            )}
          </div>

          {job.postedBy && (
            <div className="card p-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">Posted by</h2>
              <Link to={`/profile/${job.postedBy._id}`} className="flex items-center gap-3 group">
                <div className="w-12 h-12 rounded-full bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                  <AvatarImage src={job.postedBy.avatar} name={job.postedBy.name} fallbackClassName="text-primary-700 dark:text-primary-300 font-bold" />
                </div>
                <span className="min-w-0">
                  <span className="block font-bold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors truncate">{job.postedBy.name}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                    {[job.postedBy.currentRole, job.postedBy.currentCompany].filter(Boolean).join(' · ') || 'Alumnus'}
                  </span>
                </span>
              </Link>
              <div className="flex gap-2 mt-4">
                <Link to={`/profile/${job.postedBy._id}`} className="btn-secondary flex-1 justify-center">View profile</Link>
                {job.postedBy.linkedIn && (
                  <a href={job.postedBy.linkedIn} target="_blank" rel="noreferrer" className="btn-secondary" title="LinkedIn">
                    <Linkedin className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </PageContainer>
  );
}
