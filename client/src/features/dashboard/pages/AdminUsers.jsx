import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Users, GraduationCap, Briefcase, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../api';
import { adminStatsQuery, adminUsersArgs } from '../queries';
import { qk } from '../../../lib/queryKeys';
import usePagedList from '../../../lib/usePagedList';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';
import AvatarImage from '../../../components/ui/AvatarImage';
import LoadMore from '../../../components/ui/LoadMore';

const VERIF_BADGE = {
  approved: { style: 'badge-success', label: 'Verified' },
  pending:  { style: 'badge-warning', label: 'Pending' },
  rejected: { style: 'badge-danger',  label: 'Rejected' },
  none:     { style: 'badge-gray',    label: 'Unverified' },
};

export default function AdminUsers() {
  const [roleTab, setRoleTab] = useState('student');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const queryClient = useQueryClient();

  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const statsQ = useQuery(adminStatsQuery());
  const stats = statsQ.data?.stats;

  const filters = { role: roleTab, ...(term ? { search: term } : {}) };
  const list = usePagedList(...adminUsersArgs(filters));
  const users = list.items;

  const handleToggle = async (id, current) => {
    try {
      await adminApi.updateUser(id, { isActive: !current });
      list.edit(items => items.map(u => (u._id === id ? { ...u, isActive: !current } : u)));
      queryClient.invalidateQueries({ queryKey: qk.admin.all() });
      toast.success(`User ${current ? 'deactivated' : 'activated'}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update user');
    }
  };

  const tabs = [
    { key: 'student', label: 'Students', icon: GraduationCap, count: stats?.students },
    { key: 'alumni',  label: 'Alumni',   icon: Briefcase,     count: stats?.alumni },
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={Users}
        title="Users"
        subtitle="Manage student and alumni accounts separately"
      />

      {/* Separate Students & Alumni Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
          {tabs.map(({ key, label, icon: Icon, count }) => (
            <button
              key={key}
              type="button"
              onClick={() => setRoleTab(key)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                roleTab === key
                  ? 'bg-white shadow-card text-primary-700 dark:bg-slate-900 dark:text-primary-300'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
              {count !== undefined && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full tabular-nums ${
                  roleTab === key ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300' : 'bg-slate-200/70 dark:bg-slate-700'
                }`}>
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            className="input pl-10"
            placeholder={`Search ${roleTab === 'student' ? 'students' : 'alumni'} by name or email…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {list.loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map(i => <div key={i} className="skeleton h-16 rounded-2xl" />)}
        </div>
      ) : users.length === 0 ? (
        <div className="card p-12 text-center">
          <Users className="w-12 h-12 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
          <p className="font-semibold text-slate-500 dark:text-slate-400">
            {term ? `No ${roleTab === 'student' ? 'students' : 'alumni'} matching "${term}"` : `No ${roleTab === 'student' ? 'students' : 'alumni'} found`}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block card p-5">
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{roleTab === 'student' ? 'Student' : 'Alumnus'}</th>
                    <th>{roleTab === 'student' ? 'Department / Batch' : 'Role & Company'}</th>
                    <th>Verification</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const verif = VERIF_BADGE[u.verificationStatus] || (u.isVerified ? VERIF_BADGE.approved : VERIF_BADGE.none);
                    return (
                      <tr key={u._id}>
                        <td>
                          <Link to={`/profile/${u._id}`} className="flex items-center gap-3 min-w-[200px] group">
                            <div className="w-9 h-9 rounded-full bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center overflow-hidden flex-shrink-0 ring-2 ring-slate-200 dark:ring-white/10">
                              <AvatarImage src={u.avatar} name={u.name} fallbackClassName="text-primary-700 dark:text-primary-200 font-bold text-xs" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors truncate">
                                {u.name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{u.email}</p>
                            </div>
                          </Link>
                        </td>
                        <td className="text-xs text-slate-600 dark:text-slate-300">
                          {roleTab === 'student'
                            ? [u.department, u.graduationYear ? `'${String(u.graduationYear).slice(-2)}` : ''].filter(Boolean).join(' · ') || '—'
                            : [u.currentRole, u.currentCompany].filter(Boolean).join(' @ ') || u.department || '—'}
                        </td>
                        <td>
                          <span className={`badge ${verif.style}`}>{verif.label}</span>
                        </td>
                        <td>
                          <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                            {u.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => handleToggle(u._id, u.isActive)}
                            className={`text-xs px-3 py-2 rounded-lg font-semibold transition-all whitespace-nowrap ${
                              u.isActive
                                ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200 hover:bg-rose-200 dark:hover:bg-rose-500/30'
                                : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-200 dark:hover:bg-emerald-500/30'
                            }`}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {users.map((u) => {
              const verif = VERIF_BADGE[u.verificationStatus] || (u.isVerified ? VERIF_BADGE.approved : VERIF_BADGE.none);
              const meta = roleTab === 'student'
                ? [u.department, u.graduationYear ? `Batch '${String(u.graduationYear).slice(-2)}` : ''].filter(Boolean).join(' · ')
                : [u.currentRole, u.currentCompany].filter(Boolean).join(' @ ');
              return (
                <div key={u._id} className="card p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Link to={`/profile/${u._id}`} className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                      <AvatarImage src={u.avatar} name={u.name} fallbackClassName="text-primary-700 dark:text-primary-200 font-bold text-xs" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link to={`/profile/${u._id}`} className="text-sm font-bold text-slate-900 dark:text-white truncate block">
                        {u.name}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{u.email}</p>
                      {meta && <p className="text-[11px] text-primary-600 dark:text-primary-400 font-medium truncate mt-0.5">{meta}</p>}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <span className={`badge text-[11px] ${verif.style}`}>{verif.label}</span>
                      <span className={`badge text-[11px] ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle(u._id, u.isActive)}
                      className={`text-xs px-3 py-1.5 rounded-lg font-semibold ${
                        u.isActive
                          ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200'
                          : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200'
                      }`}
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {list.hasMore && (
            <div className="mt-4">
              <LoadMore onClick={list.loadMore} loading={list.loadingMore} shown={users.length} total={list.total} />
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}
