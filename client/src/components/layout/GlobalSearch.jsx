import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Briefcase, Calendar, MessageSquare, ArrowRight, Loader2 } from 'lucide-react';
import { searchApi } from '../../features/search/api';
import AvatarImage from '../ui/AvatarImage';
import { preloadRoute } from '../../app/routePreload';

const DEBOUNCE_MS = 300;
const MIN_CHARS = 2;
const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent || '');

// Turns an API response into display groups, each item carrying the link it opens
export function buildGroups(data) {
  if (!data) return [];
  return [
    { key: 'users', label: 'People', items: (data.users || []).map(u => ({
      id: u._id, to: `/profile/${u._id}`, kind: 'user', avatar: u.avatar, name: u.name,
      title: u.name, subtitle: [u.currentRole, u.currentCompany].filter(Boolean).join(' · ') || u.department || u.role,
    })) },
    { key: 'jobs', label: 'Jobs', items: (data.jobs || []).map(j => ({
      id: j._id, to: `/jobs/${j._id}`, kind: 'job', title: j.title, subtitle: [j.company, j.location].filter(Boolean).join(' · '),
    })) },
    { key: 'events', label: 'Events', items: (data.events || []).map(e => ({
      id: e._id, to: `/events/${e._id}`, kind: 'event', title: e.title, subtitle: e.type,
    })) },
    { key: 'posts', label: 'Discussions', items: (data.posts || []).map(p => ({
      id: p._id, to: `/forum/${p._id}`, kind: 'post', title: p.title, subtitle: [p.author?.name, p.category].filter(Boolean).join(' · '),
    })) },
  ].filter(g => g.items.length > 0);
}

const ICONS = { job: Briefcase, event: Calendar, post: MessageSquare };

export function ResultIcon({ item }) {
  if (item.kind === 'user') {
    return (
      <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 flex items-center justify-center overflow-hidden flex-shrink-0 font-bold text-xs">
        <AvatarImage src={item.avatar} name={item.name} letters={2} />
      </div>
    );
  }
  const Icon = ICONS[item.kind];
  return (
    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-500 dark:text-slate-300 flex items-center justify-center flex-shrink-0">
      <Icon className="w-4 h-4" />
    </div>
  );
}

export default function GlobalSearch() {
  const navigate = useNavigate();
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const requestId = useRef(0);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [data, setData] = useState(null);       // last successful response
  const [searched, setSearched] = useState(''); // the query that response belongs to
  const [active, setActive] = useState(-1);     // highlighted row; -1 = none

  const q = query.trim();
  const groups = useMemo(() => buildGroups(data), [data]);
  // Keyboard order: every result row, then the "See all results" row
  const flat = useMemo(() => groups.flatMap(g => g.items), [groups]);
  const seeAllIndex = flat.length;

  const seeAll = useCallback(() => {
    if (q.length < MIN_CHARS) return;
    setOpen(false);
    inputRef.current?.blur();
    navigate(`/search?q=${encodeURIComponent(q)}`);
  }, [q, navigate]);

  const go = useCallback((item) => {
    setOpen(false);
    inputRef.current?.blur();
    navigate(item.to);
  }, [navigate]);

  // Debounced fetch; a counter drops answers that arrive after a newer query was sent
  useEffect(() => {
    if (q.length < MIN_CHARS) {
      requestId.current++;
      setData(null); setSearched(''); setLoading(false); setError(false);
      return undefined;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      const id = ++requestId.current;
      try {
        const res = await searchApi.query(q);
        if (id !== requestId.current) return;
        setData(res.data); setSearched(q); setError(false); setActive(-1);
      } catch {
        if (id !== requestId.current) return;
        setData(null); setSearched(q); setError(true);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [q]);

  // the highlighted result (hover or arrow keys): start downloading its page
  useEffect(() => { if (active >= 0 && flat[active]) preloadRoute(flat[active].to); }, [active, flat]);

  // Ctrl+K / Cmd+K focuses the search from anywhere
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close on outside click
  useEffect(() => {
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (open) { setOpen(false); } else { setQuery(''); inputRef.current?.blur(); }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      const count = flat.length + (q.length >= MIN_CHARS && flat.length ? 1 : 0);
      if (count === 0) return;
      setActive(i => (e.key === 'ArrowDown' ? (i + 1) % count : (i <= 0 ? count - 1 : i - 1)));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0 && active < flat.length) go(flat[active]);
      else seeAll(); // nothing selected, or the "See all" row
    }
  };

  // Keep the highlighted row in view while arrowing through a long list
  useEffect(() => {
    if (active >= 0) wrapRef.current?.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const showPanel = open && q.length >= MIN_CHARS;
  const fresh = searched === q; // the data on screen belongs to what is typed now
  const rowClass = (on) => `w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
    on ? 'bg-primary-50 dark:bg-primary-500/15' : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'}`;

  let rowIndex = -1;
  return (
    <div ref={wrapRef} className="relative max-w-md w-full">
      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        role="combobox"
        aria-expanded={showPanel}
        aria-controls="global-search-results"
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Search alumni, jobs, events, discussions..."
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className="w-full pl-9 pr-14 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all dark:placeholder-slate-500"
      />
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 bg-slate-200/70 dark:bg-slate-700 px-1.5 py-0.5 rounded pointer-events-none">
        {isMac ? '⌘ K' : 'Ctrl K'}
      </span>

      {showPanel && (
        <div id="global-search-results" role="listbox"
          className="absolute left-0 right-0 top-full mt-2 z-50 max-h-[26rem] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xl py-1">
          {loading && !fresh && (
            <div className="flex items-center gap-2 px-3 py-4 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Searching…
            </div>
          )}

          {fresh && error && (
            <p className="px-3 py-4 text-xs text-slate-500 dark:text-slate-400">Search failed. Try again in a moment.</p>
          )}

          {fresh && !error && groups.length === 0 && (
            <p className="px-3 py-4 text-xs text-slate-500 dark:text-slate-400">No results for “{q}”</p>
          )}

          {fresh && !error && groups.map(group => (
            <div key={group.key}>
              <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{group.label}</p>
              {group.items.map(item => {
                rowIndex += 1;
                const idx = rowIndex;
                return (
                  <button key={`${group.key}-${item.id}`} type="button" role="option" aria-selected={active === idx}
                    data-row={idx} className={rowClass(active === idx)}
                    onMouseEnter={() => setActive(idx)} onClick={() => go(item)}>
                    <ResultIcon item={item} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-slate-900 dark:text-white truncate">{item.title}</span>
                      {item.subtitle && <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}

          {fresh && !error && groups.length > 0 && (
            <button type="button" data-row={seeAllIndex} role="option" aria-selected={active === seeAllIndex}
              className={`${rowClass(active === seeAllIndex)} border-t border-slate-100 dark:border-slate-700 mt-1 text-xs font-semibold text-primary-600 dark:text-primary-400`}
              onMouseEnter={() => setActive(seeAllIndex)} onClick={seeAll}>
              See all results for “{q}” <ArrowRight className="w-3.5 h-3.5 ml-auto" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
