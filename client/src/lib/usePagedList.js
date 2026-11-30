import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A list that loads one page at a time and grows with "Load more".
 *
 *   const list = usePagedList(async (page) => {
 *     const { data } = await jobsApi.getAll({ page, limit: 20, ...filters });
 *     return { items: data.jobs, total: data.total, pages: data.pages };
 *   }, [filters]);
 *
 *   list.items        everything loaded so far (setItems edits it, for example after creating or deleting one)
 *   list.loading      the first page is being fetched (also after the deps change)
 *   list.loaded       the first page has arrived at least once
 *   list.loadingMore  a further page is being fetched
 *   list.hasMore      there are more pages on the server
 *   list.loadMore()   fetch and append the next page;  list.reload() starts over from page 1
 *
 * When `deps` change the list starts over from page 1. A slow answer that arrives after a newer request
 * was made is ignored, so quickly changing filters can never show stale results.
 */
export default function usePagedList(loadPage, deps = []) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const page = useRef(1);
  const latest = useRef(0);
  const loader = useRef(loadPage);
  loader.current = loadPage; // always the newest closure, so filters are never stale

  const fetchPage = useCallback(async (p, append) => {
    const id = ++latest.current;
    if (append) setLoadingMore(true); else setLoading(true);
    try {
      const result = await loader.current(p);
      if (id !== latest.current) return;
      page.current = p;
      // appending skips anything already shown (an item added locally would otherwise appear twice)
      setItems((prev) => (append ? [...prev, ...result.items.filter((it) => !prev.some((x) => x._id === it._id))] : result.items));
      setTotal(result.total ?? 0);
      setHasMore(p < (result.pages ?? 1));
    } catch {
      /* keep what is already on screen; the user can try again */
    } finally {
      if (id === latest.current) { setLoading(false); setLoadingMore(false); setLoaded(true); }
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchPage(1, false); }, deps);

  return {
    items, setItems, total, hasMore, loading, loaded, loadingMore,
    loadMore: () => fetchPage(page.current + 1, true),
    reload: () => fetchPage(1, false),
  };
}
