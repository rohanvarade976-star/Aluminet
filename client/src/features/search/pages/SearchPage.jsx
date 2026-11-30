import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Users, Briefcase, Calendar, MessageSquare } from 'lucide-react';
import { searchApi } from '../api';
import PageHeader from '../../../components/ui/PageHeader';
import TabBar from '../../../components/ui/TabBar';
import Spinner from '../../../components/ui/Spinner';
import EmptyState from '../../../components/ui/EmptyState';
import { buildGroups, ResultIcon } from '../../../components/layout/GlobalSearch';
import PageContainer from '../../../components/ui/PageContainer';

const TABS = [
  { key: 'users', label: 'People', icon: Users },
  { key: 'jobs', label: 'Jobs', icon: Briefcase },
  { key: 'events', label: 'Events', icon: Calendar },
  { key: 'posts', label: 'Discussions', icon: MessageSquare },
];
const MIN_CHARS = 2;

export default function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get('q') || '').trim();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState('users');

  useEffect(() => {
    if (q.length < MIN_CHARS) { setData(null); return undefined; }
    let cancelled = false;
    setLoading(true); setError(false);
    searchApi.query(q, 20)
      .then(res => {
        if (cancelled) return;
        setData(res.data);
        // Open on the first type that has results
        const first = TABS.find(t => (res.data[t.key] || []).length > 0);
        setTab(first ? first.key : 'users');
      })
      .catch(() => { if (!cancelled) { setData(null); setError(true); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [q]);

  const groups = useMemo(() => Object.fromEntries(buildGroups(data).map(g => [g.key, g.items])), [data]);
  const tabs = TABS.map(t => ({ ...t, count: groups[t.key]?.length ?? 0 }));
  const items = groups[tab] || [];
  const total = tabs.reduce((sum, t) => sum + t.count, 0);

  return (
    <PageContainer>
      <PageHeader
        title="Search"
        subtitle={q.length >= MIN_CHARS ? `Results for “${q}”` : 'Search people, jobs, events and discussions'}
        icon={Search}
      />

      {q.length < MIN_CHARS ? (
        <EmptyState icon={Search} title="Type at least 2 characters"
          description="Use the search bar at the top, or press Ctrl K from anywhere." />
      ) : loading ? (
        <Spinner />
      ) : error ? (
        <EmptyState icon={Search} title="Search failed" description="Something went wrong. Please try again in a moment." />
      ) : total === 0 ? (
        <EmptyState icon={Search} title={`No results for “${q}”`} description="Try a different spelling, or search by skill, company or topic." />
      ) : (
        <>
          <TabBar tabs={tabs} active={tab} onChange={setTab} className="mb-5" />
          {items.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No {TABS.find(t => t.key === tab).label.toLowerCase()} match “{q}”.
            </p>
          ) : (
            <div className="card-glass divide-y divide-slate-100 dark:divide-white/10 overflow-hidden">
              {items.map(item => (
                <Link key={item.id} to={item.to}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                  <ResultIcon item={item} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</span>
                    {item.subtitle && <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</span>}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}
