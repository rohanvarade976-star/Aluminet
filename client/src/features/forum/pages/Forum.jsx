import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { forumApi } from '../api';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import { MessageSquare, ThumbsUp, Eye, Plus, Search, Pin, X, Tag, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import AvatarImage from '../../../components/ui/AvatarImage';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import { qk } from '../../../lib/queryKeys';
import { forumListArgs } from '../queries';
import PageContainer from '../../../components/ui/PageContainer';

const CATEGORIES = ['all','career','technical','campus','general','mentorship'];
const CAT_STYLES = {
  career:     'bg-primary-50 dark:bg-primary-500/20 text-primary-700 dark:text-primary-300 border-primary-100 dark:border-primary-500/30',
  technical:  'bg-primary-50 dark:bg-primary-500/20 text-primary-700 dark:text-primary-300 border-primary-100 dark:border-primary-500/30',
  campus:     'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-100 dark:border-emerald-500/30',
  general:    'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10',
  mentorship: 'bg-orange-50 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-100 dark:border-orange-500/30',
};

function NewPostModal({ onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ title: '', content: '', category: 'general', tags: '' });
  const [loading, setLoading] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await forumApi.createPost({ ...form, tags: form.tags.split(',').map(t => t.trim()).filter(Boolean) });
      toast.success('Post created!');
      // the new post belongs in every forum list, and in the dashboard's recent discussions
      queryClient.invalidateQueries({ queryKey: qk.forum.all() });
      queryClient.invalidateQueries({ queryKey: qk.me.summary() });
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };
  return (
    <div className="modal-overlay">
      <div className="modal-panel max-w-lg">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">New Discussion</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition-all dark:hover:bg-slate-800 dark:hover:text-slate-200"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Title</label>
            <input required className="input" placeholder="What's your question or topic?" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
          </div>
          <div>
            <label className="label">Details</label>
            <textarea required className="input resize-none" rows={4} placeholder="Provide more context..."
              value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.filter(c => c !== 'all').map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label flex items-center gap-1"><Tag className="w-3.5 h-3.5" /> Tags (comma separated)</label>
              <input className="input" placeholder="e.g. react, interview" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Posting…' : 'Post Discussion'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Forum() {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState(''); // the search that was submitted (typing alone does not search)
  const [showModal, setShowModal] = useState(false);

  const filters = { category: category !== 'all' ? category : undefined, search: appliedSearch || undefined };
  const list = usePagedList(...forumListArgs(filters));
  const posts = list.items;
  const loading = list.loading;

  const handleSearch = (e) => {
    e.preventDefault();
    if (search === appliedSearch) list.reload(); else setAppliedSearch(search);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Forum"
        subtitle="Questions, interview prep, and campus discussions"
        icon={MessageSquare}
        actions={
          <button type="button" onClick={() => setShowModal(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> New Post
          </button>
        }
      />

      {/* Search */}
      <form onSubmit={handleSearch} className="relative mb-5">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input className="input pl-10 pr-20" placeholder="Search discussions…"
          value={search} onChange={e => setSearch(e.target.value)} />
        <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 btn-primary btn-sm">Search</button>
      </form>

      {/* Category tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto scrollbar-hidden pb-1 -mx-1 px-1 [&>*]:flex-shrink-0 sm:flex-wrap">
        {CATEGORIES.map(c => (
          <button key={c} onClick={() => setCategory(c)}
            className={`px-3.5 py-1.5 rounded-xl text-sm font-semibold capitalize transition-all border ${
              category === c
                ? 'bg-primary-600 text-white border-transparent shadow-sm'
                : 'bg-white/80 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-primary-300 dark:hover:border-primary-500/40'}`}>
            {c}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3,4].map(i => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
      ) : posts.length === 0 ? (
        <div className="card-glass">
          <EmptyState
            icon={MessageSquare}
            title="No discussions found"
            description="Be the first to start a conversation in this category."
            actionLabel="Start a discussion"
            onAction={() => setShowModal(true)}
          />
        </div>
      ) : (
        <div className="space-y-3.5">
          {posts.map(post => {
            const replyCount = post.replyCount ?? post.replies?.length ?? 0;
            const upvotes = post.upvotes?.length || 0;
            return (
              <Link key={post._id} to={`/forum/${post._id}`}
                className="group relative flex items-center gap-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.04)] hover:shadow-[0_12px_28px_-8px_rgba(15,23,42,0.12)] dark:hover:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.55)] hover:border-primary-300/80 dark:hover:border-primary-500/40 hover:-translate-y-0.5 transition-all duration-200 animate-fade-in">

                {/* Upvote Column */}
                <div className={`hidden sm:flex flex-col items-center justify-center w-14 py-2.5 rounded-2xl border flex-shrink-0 transition-colors ${
                  upvotes >= 5
                    ? 'bg-primary-50/90 dark:bg-primary-500/15 border-primary-100 dark:border-primary-500/25 text-primary-700 dark:text-primary-300'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}>
                  <ThumbsUp className="w-4 h-4" />
                  <span className="text-sm font-extrabold mt-1 tabular-nums">{upvotes}</span>
                </div>

                {/* Main Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                    {post.isPinned && (
                      <span className="badge bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30 text-[11px]">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                    <span className={`badge border text-[11px] ${CAT_STYLES[post.category] || 'badge-gray'} capitalize`}>{post.category}</span>
                    {post.tags?.slice(0, 3).map(t => (
                      <span key={t} className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">#{t}</span>
                    ))}
                  </div>

                  <h3 className="font-bold text-slate-900 dark:text-white text-base leading-snug group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                    {post.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">{post.content}</p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700 dark:bg-primary-500/20">
                        <AvatarImage src={post.author?.avatar} name={post.author?.name} fallbackClassName="text-primary-700 font-bold text-[10px] dark:text-primary-300" />
                      </div>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{post.author?.name}</span>
                    </div>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span>{format(new Date(post.createdAt), 'MMM d')}</span>
                    <span className="sm:hidden inline-flex items-center gap-1"><ThumbsUp className="w-3 h-3" /> {upvotes}</span>
                  </div>
                </div>

                {/* Right Engagement Stats */}
                <div className="hidden md:flex items-center gap-3 flex-shrink-0 pl-4 border-l border-slate-100 dark:border-slate-800">
                  <div className="flex flex-col items-end gap-1.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      <MessageSquare className="w-3.5 h-3.5 text-primary-500" /> {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 pr-1 tabular-nums">
                      <Eye className="w-3 h-3" /> {post.views} views
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-primary-500 group-hover:translate-x-0.5 transition-all" />
                </div>
              </Link>
            );
          })}

          {list.hasMore && <LoadMore onClick={list.loadMore} loading={list.loadingMore} shown={posts.length} total={list.total} />}
        </div>
      )}

      {showModal && <NewPostModal onClose={() => setShowModal(false)} />}
    </PageContainer>
  );
}
