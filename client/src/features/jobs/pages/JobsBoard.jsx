import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { jobsApi } from '../api';
import useAuthStore from '../../auth/store';
import { Briefcase, MapPin, Search, Plus, Bookmark, BookmarkCheck, Star, X, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { ROLES } from '../../../constants/roles';
import AvatarImage from '../../../components/ui/AvatarImage';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import { qk } from '../../../lib/queryKeys';
import { jobsListArgs } from '../queries';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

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

function PostJobModal({ onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ title:'', company:'', location:'Remote', type:'full-time', experienceLevel:'fresher', description:'', requirements:'', skills:'', salary:'', applyLink:'', applyEmail:'', department:'' });
  const [loading, setLoading] = useState(false);
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, requirements: form.requirements.split('\n').filter(Boolean), skills: form.skills.split(',').map(s => s.trim()).filter(Boolean) };
      await jobsApi.create(payload);
      toast.success('Job posted!');
      // the new job belongs on the board, and may be a recommendation on student dashboards
      queryClient.invalidateQueries({ queryKey: qk.jobs.all() });
      queryClient.invalidateQueries({ queryKey: qk.me.summary() });
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 dark:border dark:border-slate-800 dark:text-slate-100 rounded-2xl p-6 w-full max-w-xl shadow-xl my-4 animate-scale-in">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Post a Job</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Job Title*</label><input required className="input" placeholder="Software Engineer" value={form.title} onChange={f('title')} /></div>
            <div><label className="label">Company*</label><input required className="input" placeholder="Google" value={form.company} onChange={f('company')} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Location</label><input className="input" placeholder="Bangalore / Remote" value={form.location} onChange={f('location')} /></div>
            <div><label className="label">Department</label><input className="input" placeholder="Computer Engineering" value={form.department} onChange={f('department')} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Type</label>
              <select className="input" value={form.type} onChange={f('type')}>
                {['full-time','internship','part-time','contract','freelance'].map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </div>
            <div><label className="label">Level</label>
              <select className="input" value={form.experienceLevel} onChange={f('experienceLevel')}>
                {['fresher','junior','mid','senior'].map(l => <option key={l} value={l} className="capitalize">{l}</option>)}
              </select>
            </div>
          </div>
          <div><label className="label">Salary Range</label><input className="input" placeholder="₹6-10 LPA / ₹20,000/month" value={form.salary} onChange={f('salary')} /></div>
          <div><label className="label">Description*</label><textarea required className="input resize-none" rows={3} placeholder="What is this role about?" value={form.description} onChange={f('description')} /></div>
          <div><label className="label">Requirements (one per line)</label><textarea className="input resize-none" rows={3} placeholder="Bachelor's in CS&#10;1+ years experience&#10;Strong communication skills" value={form.requirements} onChange={f('requirements')} /></div>
          <div><label className="label">Required Skills (comma separated)</label><input className="input" placeholder="React, Node.js, MongoDB" value={form.skills} onChange={f('skills')} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Apply Link</label><input className="input" placeholder="https://careers.company.com/..." value={form.applyLink} onChange={f('applyLink')} /></div>
            <div><label className="label">Apply Email</label><input className="input" placeholder="hr@company.com" value={form.applyEmail} onChange={f('applyEmail')} /></div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Posting…' : 'Post Job'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function JobsBoard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [showPost, setShowPost] = useState(false);
  const queryClient = useQueryClient();
  const canPost = [ROLES.ALUMNI, ROLES.ADMIN].includes(user?.role);
  const canApply = user?.role === ROLES.STUDENT;

  // The filters that were submitted (typing in the form alone does not search)
  const [filters, setFilters] = useState({});

  const list = usePagedList(...jobsListArgs(filters));
  const jobs = list.items;
  const loading = list.loading;
  // which of the loaded jobs this user has saved (the server marks them savedByMe)
  const savedJobs = useMemo(() => new Set(jobs.filter(j => j.savedByMe).map(j => j._id)), [jobs]);

  // Apply / withdraw: update the list at once, and make the job's detail page refetch
  const applyMutation = useMutation({
    mutationFn: (id) => jobsApi.apply(id).then(r => ({ id, ...r.data })),
    onSuccess: ({ id, applied, count }) => {
      toast.success(applied ? 'Application registered!' : 'Application withdrawn');
      list.edit(items => items.map(j => j._id === id ? { ...j, applied, applicantCount: count } : j));
      queryClient.invalidateQueries({ queryKey: qk.jobs.detail(id) });
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Could not update your application'),
  });

  // Save / unsave a job
  const saveMutation = useMutation({
    mutationFn: (id) => jobsApi.save(id).then(() => id),
    onSuccess: (id) => {
      toast.success(savedJobs.has(id) ? 'Removed from saved' : 'Job saved!');
      list.edit(items => items.map(j => j._id === id ? { ...j, savedByMe: !j.savedByMe } : j));
      queryClient.invalidateQueries({ queryKey: qk.jobs.detail(id) });
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Could not save the job'),
  });

  const handleSearch = e => {
    e.preventDefault();
    setFilters({ search, type: typeFilter !== 'all' ? typeFilter : undefined, level: levelFilter !== 'all' ? levelFilter : undefined });
  };

  const handleApply = (id) => applyMutation.mutate(id);
  const handleSave = (id) => saveMutation.mutate(id);

  return (
    <PageContainer>
      <PageHeader icon={Briefcase} title="Job Board" subtitle="Roles and referrals shared by alumni"
        actions={canPost && <button onClick={() => setShowPost(true)} className="btn-primary"><Plus className="w-4 h-4" /> Post a Job</button>} />

      {/* Filters */}
      <form onSubmit={handleSearch} className="card p-4 mb-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-3 sm:items-end">
        <div className="col-span-2 sm:flex-1 sm:min-w-48">
          <label className="label text-xs">Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input className="input pl-9" placeholder="Role, company, or skill…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label text-xs">Type</label>
          <select className="input" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
            <option value="all">All Types</option>
            {['full-time','internship','part-time','contract','freelance'].map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
          </select>
        </div>
        <div>
          <label className="label text-xs">Level</label>
          <select className="input" value={levelFilter} onChange={e => setLevelFilter(e.target.value)}>
            <option value="all">All Levels</option>
            {['fresher','junior','mid','senior'].map(l => <option key={l} value={l} className="capitalize">{l}</option>)}
          </select>
        </div>
        <button type="submit" className="btn-primary col-span-2 sm:col-span-1 w-full sm:w-auto">Search</button>
      </form>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">{[1,2,3,4].map(i => <div key={i} className="skeleton h-56 rounded-2xl" />)}</div>
      ) : jobs.length === 0 ? (
        <div className="card p-14 text-center">
          <Briefcase className="w-12 h-12 text-slate-200 mx-auto mb-3" />
          <p className="font-semibold text-slate-400">No jobs found</p>
          {canPost && <button onClick={() => setShowPost(true)} className="btn-primary mt-4">Post the first job</button>}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {jobs.map(job => {
            const isApplied = !!job.applied;
            const isSaved = savedJobs.has(job._id);
            const companyLetter = (job.company || 'C')[0].toUpperCase();
            const openJob = () => navigate(`/jobs/${job._id}`);
            return (
              <article
                key={job._id}
                onClick={openJob}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openJob(); } }}
                role="link"
                tabIndex={0}
                className="group relative flex flex-col h-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.05)] hover:shadow-[0_16px_34px_-10px_rgba(15,23,42,0.14)] dark:hover:shadow-[0_16px_34px_-10px_rgba(0,0,0,0.6)] hover:border-primary-300/80 dark:hover:border-primary-500/40 hover:-translate-y-0.5 transition-all duration-200 p-5 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {/* Header: Company Monogram + Title/Meta + Bookmark */}
                <div className="flex items-start gap-3.5">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 text-white font-extrabold text-lg shadow-sm"
                    style={{ background: 'linear-gradient(135deg, #0b132b 0%, #2563eb 100%)' }}
                  >
                    {companyLetter}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-base text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors leading-snug truncate">
                        {job.title}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleSave(job._id); }}
                        title={isSaved ? 'Saved' : 'Save job'}
                        aria-label={isSaved ? 'Saved' : 'Save job'}
                        className="p-1.5 -mr-1 -mt-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all flex-shrink-0"
                      >
                        {isSaved
                          ? <BookmarkCheck className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                          : <Bookmark className="w-4 h-4 text-slate-400" />}
                      </button>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{job.company}</span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <MapPin className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{job.location}</span>
                    </p>
                  </div>
                </div>

                {/* Type, Level & Compensation Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap mt-4">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`badge text-[11px] capitalize ${TYPE_COLORS[job.type] || 'badge-gray'}`}>{job.type}</span>
                    <span className={`badge text-[11px] capitalize ${LEVEL_COLORS[job.experienceLevel] || 'badge-gray'}`}>{job.experienceLevel}</span>
                  </div>
                  {job.salary && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white bg-amber-50/90 dark:bg-amber-500/15 border border-amber-200/70 dark:border-amber-500/30 px-2.5 py-0.5 rounded-full">
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500" /> {job.salary}
                    </span>
                  )}
                </div>

                {/* Recessed Summary + Skills Well */}
                <div className="mt-4 p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">{job.description}</p>
                  {job.skills?.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap mt-3">
                      {job.skills.slice(0, 4).map(s => (
                        <span key={s} className={`badge text-[11px] ${user?.skills?.map(sk => sk.toLowerCase()).includes(s.toLowerCase()) ? 'badge-success' : 'badge-gray'}`}>{s}</span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between gap-3 pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
                  {job.postedBy && (
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20">
                        <AvatarImage src={job.postedBy.avatar} name={job.postedBy.name} fallbackClassName="text-primary-700 font-bold text-[10px] dark:text-primary-300" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">{job.postedBy.name}</p>
                        <p className="text-[10px] text-slate-400 truncate">{formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}</p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2 ml-auto flex-shrink-0">
                    {canApply && (isApplied ? (
                      <span className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30" aria-disabled="true">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleApply(job._id); }}
                        disabled={applyMutation.isPending}
                        className="btn-primary btn-sm rounded-xl h-9 px-4"
                      >
                        Apply Now
                      </button>
                    ))}
                    <span
                      aria-hidden="true"
                      className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-500 group-hover:text-primary-600 group-hover:border-primary-200 dark:group-hover:border-primary-500/40 dark:group-hover:text-primary-400 transition-all"
                    >
                      <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
          {list.hasMore && <div className="md:col-span-2"><LoadMore onClick={list.loadMore} loading={list.loadingMore} shown={jobs.length} total={list.total} /></div>}
        </div>
      )}

      {showPost && <PostJobModal onClose={() => setShowPost(false)} />}
    </PageContainer>
  );
}
