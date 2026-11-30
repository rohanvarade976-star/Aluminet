import { useCallback, useMemo } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { queryClient as sharedClient } from './queryClient';

const nextPageOf = (last, all) => (all.length < (last.pages ?? 1) ? all.length + 1 : undefined);

// Fetch the first page into the cache ahead of time (used when a link is hovered). Same key and loader as usePagedList.
export const prefetchPaged = (queryKey, loadPage) => sharedClient.prefetchInfiniteQuery({
  queryKey,
  queryFn: ({ pageParam }) => loadPage(pageParam),
  initialPageParam: 1,
  getNextPageParam: nextPageOf,
  pages: 1,
});

/**
 * A list that loads one page at a time and grows with "Load more", cached by TanStack Query.
 *
 *   const list = usePagedList(qk.jobs.list(filters), async (page) => {
 *     const { data } = await jobsApi.getAll({ page, limit: 12, ...filters });
 *     return { items: data.jobs, total: data.total, pages: data.pages };
 *   });
 *
 *   list.items        everything loaded so far, across all cached pages
 *   list.loading      true only while there is NO data yet (first visit): show the skeleton then
 *   list.loaded       the first page has arrived (from the network or the cache)
 *   list.refreshing   a quiet background refresh is running (the cached data stays on screen)
 *   list.loadingMore  a further page is being fetched;  list.hasMore  there are more pages
 *   list.loadMore()   fetch the next page;  list.reload() refetch;  list.error  the last fetch failed
 *   list.edit(fn)     change the cached items in place, fn(items) -> items (for optimistic updates)
 *
 * The key holds the filters, so each filter combination has its own cache entry. Coming back to a list shows
 * the cached pages at once and refreshes them in the background.
 */
export default function usePagedList(queryKey, loadPage, { enabled = true } = {}) {
  const queryClient = useQueryClient();
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => loadPage(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageOf,
    enabled,
  });

  const items = useMemo(() => {
    const seen = new Set();
    // a page shifted by a new item on the server could repeat one: show each only once
    return (query.data?.pages || []).flatMap((p) => p.items).filter((it) => {
      if (it?._id === undefined) return true;
      if (seen.has(it._id)) return false;
      seen.add(it._id);
      return true;
    });
  }, [query.data]);

  const keyText = JSON.stringify(queryKey);
  const edit = useCallback((fn) => {
    queryClient.setQueryData(queryKey, (data) => data && ({
      ...data,
      pages: data.pages.map((p) => ({ ...p, items: fn(p.items) })),
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, keyText]);

  return {
    items,
    total: query.data?.pages?.[0]?.total ?? 0,
    hasMore: !!query.hasNextPage,
    loading: query.isPending,
    loaded: !query.isPending,
    refreshing: query.isFetching && !query.isPending && !query.isFetchingNextPage,
    loadingMore: query.isFetchingNextPage,
    error: query.isError,
    loadMore: () => query.fetchNextPage(),
    reload: () => query.refetch(),
    edit,
  };
}
