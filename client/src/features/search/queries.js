import { searchApi } from './api';
import { qk } from '../../lib/queryKeys';

// Search results for a text, kept 30 seconds (the same words typed again are instant)
export const searchQuery = (q, limit) => ({
  queryKey: qk.search.query(q, limit),
  queryFn: () => searchApi.query(q, limit).then(r => r.data),
  enabled: q.length >= 2,
  staleTime: 30 * 1000,
  retry: false,
});
