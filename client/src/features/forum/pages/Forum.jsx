import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { forumApi } from '../api';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import { MessageSquare, ThumbsUp, Eye, Plus, Search, Pin, X, Tag } from 'lucide-react';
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
        title="Community Forum"
        subtitle="Ask questions, share knowledge, connect with peers"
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
      <div className="flex gap-2 mb-5 flex-wrap">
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
        <div className="space-y-3">
          {posts.map(post => (
            <Link key={post._id} to={`/forum/${post._id}`}
              className="card-hover p-5 block animate-fade-in">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    {post.isPinned && (
                      <span className="badge bg-amber-50 text-amber-600 border border-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/30">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                    <span className={`badge border ${CAT_STYLES[post.category] || 'badge-gray'} capitalize`}>{post.category}</span>
                  </div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base leading-snug hover:text-primary-600 dark:hover:text-primary-400 transition-colors">{post.title}</h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{post.content}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs text-slate-500 dark:text-slate-400 [&>*]:whitespace-nowrap">
                    <div className="flex items-center gap-1 min-w-0">
                      <div className="w-5 h-5 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden dark:bg-primary-500/20">
                        <AvatarImage src={post.author?.avatar} name={post.author?.name} fallbackClassName="text-primary-700 font-bold text-xs dark:text-primary-300" />
                      </div>
                      <span className="font-medium text-slate-500 dark:text-slate-400">{post.author?.name}</span>
                    </div>
                    <span>{format(new Date(post.createdAt), 'MMM d')}</span>
                    <span className="flex items-center gap-1"><Eye className="w-3 h-3" /> {post.views}</span>
                    <span className="flex items-center gap-1"><ThumbsUp className="w-3 h-3" /> {post.upvotes?.length || 0}</span>
                    <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {post.replyCount ?? post.replies?.length ?? 0} {(post.replyCount ?? post.replies?.length ?? 0) === 1 ? 'reply' : 'replies'}</span>
                  </div>
                  {post.tags?.length > 0 && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      {post.tags.slice(0,4).map(t => <span key={t} className="badge-gray text-xs">#{t}</span>)}
                    </div>
                  )}
                </div>
              </div>
            </Link>
          ))}

          {list.hasMore && <LoadMore onClick={list.loadMore} loading={list.loadingMore} shown={posts.length} total={list.total} />}
        </div>
      )}

      {showModal && <NewPostModal onClose={() => setShowModal(false)} />}
    </PageContainer>
  );
}
