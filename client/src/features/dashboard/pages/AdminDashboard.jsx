import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../api';
import { adminStatsQuery, adminUsersArgs, fraudLogsQuery } from '../queries';
import { qk } from '../../../lib/queryKeys';
import StatCard from '../../../components/ui/StatCard';
import PageHeader from '../../../components/ui/PageHeader';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import { Users, GraduationCap, Calendar, BookOpen, ShieldAlert, UserCheck, Shield, CheckCircle, LayoutDashboard, FileCheck, Activity, PieChart as PieIcon, Sparkles, ArrowRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import useThemeStore from '../../../store/themeStore';
import AvatarImage from '../../../components/ui/AvatarImage';
import LoadMore from '../../../components/ui/LoadMore';
import usePagedList from '../../../lib/usePagedList';
import PageContainer from '../../../components/ui/PageContainer';

const ACTIVITY_TABS = [
  { key: 'newUsers', label: 'New users', color: '#2563eb' },
  { key: 'sessions', label: 'Sessions', color: '#0ea5e9' },
  { key: 'messages', label: 'Messages', color: '#059669' },
];
const STATUS_META = [
  { key: 'pending', label: 'Pending', color: '#f59e0b' },
  { key: 'confirmed', label: 'Confirmed', color: '#3b82f6' },
  { key: 'completed', label: 'Completed', color: '#10b981' },
  { key: 'cancelled', label: 'Cancelled', color: '#94a3b8' },
];

export default function AdminDashboard() {
  const queryClient = useQueryClient();
  const [activityTab, setActivityTab] = useState('newUsers');
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';

  // Recent users: 8 at a time, with "Load more"
  const usersList = usePagedList(...adminUsersArgs());
  const users = usersList.items;

  // Cached: the page shows the last numbers at once and refreshes them quietly
  const statsQ = useQuery(adminStatsQuery());
  const fraudQ = useQuery(fraudLogsQuery());
  const data = statsQ.data;
  const fraudLogs = fraudQ.data || [];
  const loading = statsQ.isPending || fraudQ.isPending;

  // Activating / deactivating a user changes the user lists and the totals
  const toggleUser = useMutation({
    mutationFn: ({ userId, isActive }) => adminApi.updateUser(userId, { isActive: !isActive }),
    onSuccess: (_res, { userId, isActive }) => {
      usersList.edit(items => items.map(u => u._id === userId ? { ...u, isActive: !isActive } : u));
      queryClient.invalidateQueries({ queryKey: qk.admin.all() });
      toast.success('User updated');
    },
    onError: () => toast.error('Failed'),
  });

  // Resolving a fraud alert clears it from the list and from the "Fraud Alerts" total
  const resolveFraud = useMutation({
    mutationFn: (logId) => adminApi.resolveFraud(logId),
    onSuccess: (_res, logId) => {
      queryClient.setQueryData(qk.admin.fraud(), logs => (logs || []).filter(l => l._id !== logId));
      queryClient.invalidateQueries({ queryKey: qk.admin.stats() });
      toast.success('Resolved');
    },
    onError: () => toast.error('Failed'),
  });

  if (loading || !usersList.loaded) return <PageSkeleton />;

  const monthLabels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const chartData = (data?.monthlySignups || []).map(m => ({
    name: monthLabels[m._id.month - 1],
    signups: m.count
  }));

  // Real aggregates from /admin/stats
  const activity = (data?.last30Days || []).map(d => ({ ...d, label: format(new Date(`${d.date}T00:00:00`), 'd MMM') }));
  const activeTab = ACTIVITY_TABS.find(t => t.key === activityTab);
  const activityTotal = activity.reduce((sum, d) => sum + (d[activityTab] || 0), 0);
  const statusData = STATUS_META.map(m => ({ ...m, value: data?.sessionStatus?.[m.key] || 0 }));
  const statusTotal = statusData.reduce((sum, d) => sum + d.value, 0);
  const topSkills = data?.topMentoringSkills || [];
  const axisTick = { fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' };

  const tooltipStyle = isDark
    ? { background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: 13, color: '#f8fafc' }
    : { background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', fontSize: 13 };

  const handleToggle = (userId, isActive) => toggleUser.mutate({ userId, isActive });
  const handleResolveFraud = (logId) => resolveFraud.mutate(logId);

  return (
    <PageContainer>
      <PageHeader
        title="Admin Dashboard"
        subtitle="Platform overview and management"
        icon={LayoutDashboard}
        actions={
          <Link to="/admin/verify" className="btn-secondary">
            <Shield className="w-4 h-4" /> Verifications
          </Link>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 sm:gap-4 mb-6">
        <StatCard icon={Users} label="Users" value={data?.stats?.totalUsers || 0} color="primary" />
        <StatCard icon={UserCheck} label="Students" value={data?.stats?.students || 0} color="primary" />
        <StatCard icon={GraduationCap} label="Alumni" value={data?.stats?.alumni || 0} color="primary" />
        <StatCard icon={Calendar} label="Events" value={data?.stats?.events || 0} color="green" />
        <StatCard icon={BookOpen} label="Sessions" value={data?.stats?.sessions || 0} color="amber" />
        <StatCard icon={ShieldAlert} label="Fraud Alerts" value={data?.stats?.pendingFraud || 0} color="red" />
        <Link to="/admin/verify" className="block">
          <StatCard icon={FileCheck} label="Verifications" value={data?.stats?.pendingVerifications || 0} color="primary" />
        </Link>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 card-glass p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary-500 dark:text-primary-400" /> Activity, last 30 days
            </h2>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-0.5 rounded-lg text-xs font-semibold">
              {ACTIVITY_TABS.map(t => (
                <button key={t.key} type="button" onClick={() => setActivityTab(t.key)}
                  className={`px-3 py-1.5 rounded-md transition-all ${
                    activityTab === t.key ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{activityTotal} {activeTab.label.toLowerCase()} in total</p>
          {activity.length > 0 ? (
            <div className="w-full h-[240px] min-h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activity} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9'} />
                  <XAxis dataKey="label" interval={4} tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey={activityTab} name={activeTab.label} stroke={activeTab.color} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[200px] flex items-center justify-center">
              <p className="text-slate-500 dark:text-slate-400 text-sm">No activity data yet</p>
            </div>
          )}
        </div>

        <div className="card-glass p-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
            <PieIcon className="w-5 h-5 text-primary-500 dark:text-primary-400" /> Session status
          </h2>
          {statusTotal > 0 ? (
            <>
              <div className="relative w-full h-[170px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="label" innerRadius={55} outerRadius={78} paddingAngle={2} stroke="none">
                      {statusData.map(d => <Cell key={d.key} fill={d.color} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">{statusTotal}</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Sessions</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-4">
                {statusData.map(d => (
                  <div key={d.key} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />{d.label}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">{d.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-[200px] flex items-center justify-center">
              <p className="text-slate-500 dark:text-slate-400 text-sm">No sessions yet</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 card-glass p-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Monthly Signups</h2>
          {chartData.length > 0 ? (
            <div className="w-full h-[240px] min-h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9'} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="signups" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[200px] flex items-center justify-center">
              <p className="text-slate-500 dark:text-slate-400 text-sm">No signup data yet</p>
            </div>
          )}
        </div>

        <div className="card-glass p-6 flex flex-col min-h-[280px]">
          <div className="flex items-center justify-between gap-3 mb-4 flex-shrink-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-500 dark:text-rose-400" /> Fraud Alerts
            </h2>
            <Link to="/admin/verify" className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline whitespace-nowrap">
              Queue <ArrowRight className="w-3 h-3 inline" />
            </Link>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
            {fraudLogs.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-2 dark:text-emerald-400" />
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">All clear</p>
              </div>
            ) : fraudLogs.slice(0, 5).map(log => (
              <div key={log._id} className="flex items-start gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-rose-800 dark:text-rose-200">{log.user?.name || 'Unknown user'}</p>
                  <p className="text-xs text-rose-700 dark:text-rose-300 truncate mt-0.5">{log.reason}</p>
                  <p className="text-xs text-rose-600/80 dark:text-rose-400/80 mt-0.5">Score: {log.score}</p>
                </div>
                <button type="button" onClick={() => handleResolveFraud(log._id)}
                  className="text-xs bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1.5 rounded-lg flex-shrink-0 font-semibold">
                  Resolve
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card-glass p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary-500 dark:text-primary-400" /> Top mentoring skills
          </h2>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Share of the {data?.mentoringAlumni || 0} alumni currently mentoring
          </span>
        </div>
        {topSkills.length > 0 ? (
          <div className="space-y-3">
            {topSkills.map(s => (
              <div key={s.skill}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{s.skill}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-slate-900 dark:text-white">{s.share}%</span> · {s.mentors} mentors · {s.sessions} sessions
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-primary-600 rounded-full" style={{ width: `${Math.min(s.share, 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-500 dark:text-slate-400 text-sm py-6 text-center">No mentoring activity yet</p>
        )}
      </div>

      <div className="card-glass p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recent Users</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{data?.stats?.totalUsers || 0} total accounts</p>
          </div>
          <Link to="/admin/users" className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1">
            Manage Students &amp; Alumni <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Verified</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u._id}>
                  <td>
                    <div className="flex items-center gap-3 min-w-[180px]">
                      <div className="w-9 h-9 rounded-full bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center overflow-hidden flex-shrink-0 ring-2 ring-slate-200 dark:ring-white/10">
                        <AvatarImage src={u.avatar} name={u.name} fallbackClassName="text-primary-700 dark:text-primary-200 font-bold text-xs" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{u.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`badge capitalize ${
                      u.role === 'admin' ? 'badge-danger'
                      : u.role === 'alumni' ? 'badge-gray'
                      : 'badge-primary'}`}>{u.role}</span>
                  </td>
                  <td>
                    <span className={`badge ${u.isVerified ? 'badge-success' : 'badge-warning'}`}>
                      {u.isVerified ? 'Verified' : 'Pending'}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="text-right">
                    <button type="button" onClick={() => handleToggle(u._id, u.isActive)}
                      className={`text-xs px-3 py-2 rounded-lg font-semibold transition-all whitespace-nowrap ${
                        u.isActive
                          ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200 hover:bg-rose-200 dark:hover:bg-rose-500/30'
                          : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-200 dark:hover:bg-emerald-500/30'}`}>
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {usersList.hasMore && <LoadMore onClick={usersList.loadMore} loading={usersList.loadingMore} shown={users.length} total={usersList.total} />}
      </div>
    </PageContainer>
  );
}
