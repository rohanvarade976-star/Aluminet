import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { forumApi } from '../api';
import useAuthStore from '../../auth/store';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import { ArrowLeft, ThumbsUp, Send, Trash2, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';
import { qk } from '../../../lib/queryKeys';

export default function ThreadDetail() {
  const { id } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [reply, setReply] = useState('');
  const key = qk.forum.detail(id);

  // Cached per thread: revisiting shows it at once and refreshes it quietly
  const { data: post, isPending: loading } = useQuery({
    queryKey: key,
    queryFn: () => forumApi.getPost(id).then(r => r.data.post),
  });
  const refreshForum = () => queryClient.invalidateQueries({ queryKey: qk.forum.all() }); // lists show reply and upvote counts

  const replyMutation = useMutation({
    mutationFn: (text) => forumApi.addReply(id, text).then(r => r.data),
    onSuccess: (data) => {
      queryClient.setQueryData(key, prev => prev && ({ ...prev, replies: [...(prev.replies || []), data.reply] }));
      setReply('');
      toast.success('Reply posted!');
      refreshForum();
    },
    onError: () => toast.error('Failed to post reply'),
  });
  const submitting = replyMutation.isPending;
  const handleReply = (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    replyMutation.mutate(reply);
  };

  // Upvote toggles, and the count changes at once; it is put back if the server says no
  const upvoteMutation = useMutation({
    mutationFn: () => forumApi.upvote(id).then(r => r.data),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, prev => {
        if (!prev) return prev;
        const mine = (prev.upvotes || []).some(u => u === user._id);
        return { ...prev, upvotes: mine ? prev.upvotes.filter(u => u !== user._id) : [...(prev.upvotes || []), user._id] };
      });
      return { previous };
    },
    onError: (_err, _vars, ctx) => { queryClient.setQueryData(key, ctx?.previous); toast.error('Failed'); },
    onSettled: () => { queryClient.invalidateQueries({ queryKey: key }); refreshForum(); },
  });
  const handleUpvote = () => upvoteMutation.mutate();

  const deleteMutation = useMutation({
    mutationFn: () => forumApi.deletePost(id),
    onSuccess: () => {
      toast.success('Post deleted');
      queryClient.removeQueries({ queryKey: key });
      refreshForum();
      queryClient.invalidateQueries({ queryKey: qk.me.summary() }); // recent discussions on the dashboard
      navigate('/forum');
    },
    onError: () => toast.error('Delete failed'),
  });
  const handleDelete = () => {
    if (!window.confirm('Delete this post?')) return;
    deleteMutation.mutate();
  };

  if (loading) return <PageSkeleton />;
  if (!post) return <PageContainer><p className="text-slate-500 dark:text-slate-400">Post not found.</p></PageContainer>;

  const CATEGORY_COLORS = {
    career:'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300', technical:'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300',
    campus:'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300', general:'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300', mentorship:'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
  };

  return (
    <PageContainer>
      <Link to="/forum" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6 dark:text-slate-400 dark:hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to Forum
      </Link>

      {/* Main post */}
      <div className="card p-6 mb-6">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20">
            <AvatarImage src={post.author?.avatar} name={post.author?.name} fallbackClassName="text-primary-700 font-bold dark:text-primary-300" />
          </div>
          <div className="flex-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Link to={`/profile/${post.author?._id}`} className="font-semibold text-gray-900 hover:text-primary-600 dark:text-white dark:hover:text-primary-300">{post.author?.name}</Link>
                <p className="text-xs text-gray-400 mt-0.5">{post.author?.role === 'alumni' ? `Alumni · ${post.author?.currentRole}` : 'Student'} · {format(new Date(post.createdAt), 'MMM d, yyyy')}</p>
              </div>
              {(post.author?._id === user?._id || user?.role === 'admin') && (
                <button onClick={handleDelete} className="p-1.5 text-red-400 hover:bg-red-50 rounded-lg transition-all dark:hover:bg-red-500/15">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <h1 className="text-xl font-bold text-gray-900 mt-3 dark:text-white">{post.title}</h1>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className={`badge text-xs ${CATEGORY_COLORS[post.category] || 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300'}`}>{post.category}</span>
              {post.tags?.map(tag => <span key={tag} className="badge bg-gray-50 text-gray-500 text-xs dark:bg-slate-800/50 dark:text-slate-400">#{tag}</span>)}
            </div>
            <p className="text-gray-700 mt-4 leading-relaxed whitespace-pre-wrap dark:text-slate-200">{post.content}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 [&>*]:whitespace-nowrap">
              <button onClick={handleUpvote}
                className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-primary-600 transition-colors dark:text-slate-400 dark:hover:text-primary-300">
                <ThumbsUp className="w-4 h-4" /> {post.upvotes?.length || 0} upvotes
              </button>
              <span className="text-sm text-gray-400">{post.replies?.length || 0} replies</span>
              <span className="text-sm text-gray-400">{post.views || 0} views</span>
            </div>
          </div>
        </div>
      </div>

      {/* Replies */}
      <h2 className="font-semibold text-gray-900 mb-4 dark:text-white">{post.replies?.length || 0} Replies</h2>

      <div className="space-y-4 mb-6">
        {post.replies?.map((reply) => (
          <div key={reply._id} className={`card p-4 ${reply.isAccepted ? 'border-green-200 bg-green-50 dark:border-green-500/30 dark:bg-green-500/10' : ''}`}>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20">
                <AvatarImage src={reply.author?.avatar} name={reply.author?.name} fallbackClassName="text-primary-700 font-semibold text-sm dark:text-primary-300" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link to={`/profile/${reply.author?._id}`} className="font-medium text-sm text-gray-900 hover:text-primary-600 dark:text-white dark:hover:text-primary-300">{reply.author?.name}</Link>
                  {reply.author?.role === 'alumni' && (
                    <span className="badge bg-green-100 text-green-700 text-xs dark:bg-green-500/20 dark:text-green-300">Alumni</span>
                  )}
                  {reply.isAccepted && (
                    <span className="badge bg-green-100 text-green-700 text-xs flex items-center gap-1 dark:bg-green-500/20 dark:text-green-300">
                      <CheckCircle className="w-3 h-3" /> Accepted
                    </span>
                  )}
                  <span className="text-xs text-gray-400">{format(new Date(reply.createdAt), 'MMM d')}</span>
                </div>
                <p className="text-gray-700 mt-2 text-sm leading-relaxed whitespace-pre-wrap dark:text-slate-200">{reply.content}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs text-gray-400">{reply.upvotes?.length || 0} upvotes</span>
                </div>
              </div>
            </div>
          </div>
        ))}
        {(!post.replies || post.replies.length === 0) && (
          <p className="text-sm text-gray-400 text-center py-6">No replies yet. Be the first!</p>
        )}
      </div>

      {/* Reply form */}
      {!post.isClosed ? (
        <div className="card p-5">
          <h3 className="font-medium text-gray-900 mb-3 dark:text-white">Add a Reply</h3>
          <form onSubmit={handleReply} className="space-y-3">
            <textarea required className="input resize-none" rows={4}
              placeholder="Share your thoughts, experience or answer…"
              value={reply} onChange={e => setReply(e.target.value)} />
            <button type="submit" disabled={submitting}
              className="btn-primary flex gap-2">
              <Send className="w-4 h-4" /> {submitting ? 'Posting…' : 'Post Reply'}
            </button>
          </form>
        </div>
      ) : (
        <div className="card p-4 text-center text-gray-400 text-sm">This thread is closed.</div>
      )}
    </PageContainer>
  );
}
