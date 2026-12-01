import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { studyGroupApi } from '../api';
import { myStudyGroupsQuery, studyGroupsListArgs } from '../queries';
import useAuthStore from '../../auth/store';
import useSocketStore from '../../chat/socketStore';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import { qk } from '../../../lib/queryKeys';
import { Users, Search, Plus, BookOpen, Send, X, Hash, Lock, Globe, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

function CreateGroupModal({ onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name:'', description:'', subject:'', maxMembers:10, schedule:'', meetLink:'', tags:'', department:'', isPublic:true });
  const [loading, setLoading] = useState(false);
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, tags: form.tags.split(',').map(t => t.trim()).filter(Boolean), maxMembers: Number(form.maxMembers) };
      await studyGroupApi.create(payload);
      toast.success('Study group created!');
      // a new group is in Discover and in My Groups (the creator is its first member)
      queryClient.invalidateQueries({ queryKey: qk.studyGroups.all() });
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 dark:border dark:border-slate-800 dark:text-slate-100 rounded-2xl p-6 w-full max-w-lg shadow-xl animate-scale-in">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Create Study Group</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div><label className="label">Group Name*</label><input required className="input" placeholder="e.g. DBMS Exam Prep 2025" value={form.name} onChange={f('name')} /></div>
          <div><label className="label">Subject / Topic*</label><input required className="input" placeholder="e.g. Database Management Systems" value={form.subject} onChange={f('subject')} /></div>
          <div><label className="label">Description</label><textarea className="input resize-none" rows={2} placeholder="What will this group focus on?" value={form.description} onChange={f('description')} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Max Members</label><input type="number" min={2} max={50} className="input" value={form.maxMembers} onChange={f('maxMembers')} /></div>
            <div><label className="label">Department</label><input className="input" placeholder="Computer Engg" value={form.department} onChange={f('department')} /></div>
          </div>
          <div><label className="label">Schedule</label><input className="input" placeholder="e.g. Weekdays 7-9 PM" value={form.schedule} onChange={f('schedule')} /></div>
          <div><label className="label">Meet Link (optional)</label><input className="input" placeholder="https://meet.google.com/..." value={form.meetLink} onChange={f('meetLink')} /></div>
          <div><label className="label">Tags (comma separated)</label><input className="input" placeholder="dbms, sql, exam" value={form.tags} onChange={f('tags')} /></div>
          <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
            <button type="button" onClick={() => setForm(p => ({ ...p, isPublic: true }))}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold border transition-all ${form.isPublic ? 'bg-primary-600 text-white border-primary-600' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-300 border-slate-200 dark:border-slate-700'}`}>
              <Globe className="w-4 h-4" /> Public
            </button>
            <button type="button" onClick={() => setForm(p => ({ ...p, isPublic: false }))}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold border transition-all ${!form.isPublic ? 'bg-primary-600 text-white border-primary-600' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-300 border-slate-200 dark:border-slate-700'}`}>
              <Lock className="w-4 h-4" /> Private
            </button>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Creating…' : 'Create Group'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function GroupChat({ group, onClose }) {
  const { user } = useAuthStore();
  const { socket } = useSocketStore();
  const [messages, setMessages] = useState(group.messages || []);
  const [input, setInput] = useState('');
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!socket) return;
    socket.emit('join_group', group._id);
    socket.on('group_message', (msg) => {
      setMessages(prev => [...prev, msg]);
    });
    return () => {
      socket.emit('leave_group', group._id);
      socket.off('group_message');
    };
  }, [socket, group._id]);

  const sendMutation = useMutation({
    mutationFn: (text) => studyGroupApi.sendMessage(group._id, text).then(r => r.data),
    onSuccess: (data) => {
      setMessages(prev => [...prev, { ...data.message, sender: { _id: user._id, name: user.name, avatar: user.avatar } }]);
      setInput('');
      queryClient.invalidateQueries({ queryKey: qk.studyGroups.detail(group._id) }); // the cached group has the messages
    },
    onError: () => toast.error('Failed to send'),
  });
  const sending = sendMutation.isPending;
  const send = () => { if (input.trim()) sendMutation.mutate(input.trim()); };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-end justify-end z-50 p-4">
      <div className="bg-white dark:bg-slate-900 dark:border dark:border-slate-800 dark:text-slate-100 rounded-2xl w-full max-w-md h-[520px] flex flex-col shadow-xl animate-scale-in">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <p className="font-bold text-slate-900 dark:text-white text-sm">{group.name}</p>
            <p className="text-xs text-slate-400">{group.members?.length} members · {group.subject}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400"><X className="w-4 h-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 && <p className="text-center text-sm text-slate-400 py-8">No messages yet. Start the conversation!</p>}
          {messages.map((m, i) => {
            const isMe = m.sender?._id === user._id || m.sender === user._id;
            return (
              <div key={i} className={`flex gap-2 ${isMe ? 'flex-row-reverse' : ''}`}>
                <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 overflow-hidden dark:bg-primary-500/20">
                  <AvatarImage src={m.sender?.avatar} name={m.sender?.name} fallbackClassName="text-primary-700 font-bold text-xs dark:text-primary-300" />
                </div>
                <div className={`max-w-[75%] px-3 py-2 rounded-2xl text-sm ${isMe ? 'bg-primary-600 text-white rounded-tr-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-sm'}`}>
                  {!isMe && <p className="text-xs font-semibold mb-0.5 opacity-70">{m.sender?.name}</p>}
                  {m.content}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex gap-2 p-3 border-t border-slate-100 dark:border-slate-800">
          <input className="flex-1 input py-2 text-sm" placeholder="Type a message…"
            value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
          <button onClick={send} disabled={sending || !input.trim()} className="w-9 h-9 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 rounded-xl flex items-center justify-center transition-all">
            <Send className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StudyGroups() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('discover');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [chatGroup, setChatGroup] = useState(null);

  // Discover is a cached list (12 at a time); My Groups is a cached query. Each shows the skeleton only on a first visit.
  const discover = usePagedList(...studyGroupsListArgs());
  const mineQ = useQuery(myStudyGroupsQuery());
  const groups = discover.items;
  const myGroups = mineQ.data || [];
  const loading = tab === 'discover' ? discover.loading : mineQ.isPending;

  // Join / leave changes both lists (and the member counts), so both refetch
  const joinMutation = useMutation({
    mutationFn: (id) => studyGroupApi.join(id).then(r => r.data),
    onSuccess: (data) => {
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: qk.studyGroups.all() });
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });
  const handleJoin = (id) => joinMutation.mutate(id);

  const openChat = async (group) => {
    try {
      const fresh = await queryClient.fetchQuery({
        queryKey: qk.studyGroups.detail(group._id),
        queryFn: () => studyGroupApi.getOne(group._id).then(r => r.data.group),
        staleTime: 0, // opening a chat always wants the latest messages
      });
      setChatGroup(fresh);
    } catch { toast.error('Could not open the chat'); }
  };

  const filtered = groups.filter(g =>
    !search || g.name.toLowerCase().includes(search.toLowerCase()) ||
    g.subject.toLowerCase().includes(search.toLowerCase()) ||
    g.tags?.some(t => t.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) return <PageSkeleton />;

  const display = tab === 'discover' ? filtered : myGroups;

  return (
    <PageContainer>
      <PageHeader icon={BookOpen} title="Study Groups" subtitle="Find peers to study with and ace your exams together"
        actions={<button onClick={() => setShowCreate(true)} className="btn-primary"><Plus className="w-4 h-4" /> Create Group</button>} />

      <div className="flex gap-2 mb-5">
        {['discover','mine'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize transition-all border ${tab === t ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700 dark:hover:border-slate-600'}`}>
            {t === 'discover' ? `Discover${discover.loading ? '' : ` (${discover.total})`}` : `My Groups${mineQ.isPending ? '' : ` (${myGroups.length})`}`}
          </button>
        ))}
      </div>

      {tab === 'discover' && (
        <div className="relative mb-5">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input className="input pl-10 max-w-md" placeholder="Search groups by name, subject, or tag…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      )}

      {display.length === 0 ? (
        <div className="card p-14 text-center">
          <BookOpen className="w-12 h-12 text-slate-200 mx-auto mb-3" />
          <p className="font-semibold text-slate-400">{tab === 'mine' ? 'You haven\'t joined any groups yet' : 'No groups found'}</p>
          <button onClick={() => setShowCreate(true)} className="btn-primary mt-4">Create the first group</button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {display.map(group => {
            const isMember = group.members?.some(m => m._id === user._id || m === user._id);
            const isFull = group.members?.length >= group.maxMembers;
            return (
              <div key={group._id} className="card-hover p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center flex-shrink-0 dark:bg-primary-500/10">
                    <BookOpen className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div className="flex items-center gap-1">
                    {group.isPublic ? <Globe className="w-3.5 h-3.5 text-slate-400" /> : <Lock className="w-3.5 h-3.5 text-slate-400" />}
                    {isMember && <span className="badge-success text-xs">Joined</span>}
                  </div>
                </div>
                <h3 className="font-bold text-slate-900 mb-0.5 dark:text-white">{group.name}</h3>
                <p className="text-sm text-primary-600 font-medium mb-1 dark:text-primary-400">{group.subject}</p>
                {group.description && <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 mb-3">{group.description}</p>}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-3 text-xs text-slate-400 [&>*]:whitespace-nowrap">
                  <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{group.members?.length}/{group.maxMembers}</span>
                  {group.schedule && <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{group.schedule}</span>}
                </div>
                {group.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {group.tags.slice(0,3).map(t => <span key={t} className="badge-gray text-xs"><Hash className="w-2.5 h-2.5" />{t}</span>)}
                  </div>
                )}
                <div className="flex gap-2 pt-3 border-t border-slate-50">
                  {isMember && (
                    <button onClick={() => openChat(group)} className="btn-primary flex-1">
                      <Send className="w-3.5 h-3.5" /> Open Chat
                    </button>
                  )}
                  <button onClick={() => handleJoin(group._id)}
                    disabled={isFull && !isMember}
                    className={`flex-1 text-sm font-semibold py-2 rounded-xl transition-all border ${
                      isMember ? 'bg-red-50 text-red-600 border-red-100 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/30 dark:hover:bg-red-500/15'
                      : isFull ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed dark:bg-slate-800/50 dark:border-slate-700'
                      : 'btn-secondary'}`}>
                    {isMember ? 'Leave' : isFull ? 'Full' : 'Join Group'}
                  </button>
                </div>
              </div>
            );
          })}
          {tab === 'discover' && discover.hasMore && (
            <div className="col-span-full">
              <LoadMore onClick={discover.loadMore} loading={discover.loadingMore} shown={groups.length} total={discover.total} />
            </div>
          )}
        </div>
      )}

      {showCreate && <CreateGroupModal onClose={() => setShowCreate(false)} />}
      {chatGroup && <GroupChat group={chatGroup} onClose={() => setChatGroup(null)} />}
    </PageContainer>
  );
}
