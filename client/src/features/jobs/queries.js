import { jobsApi } from './api';
import { qk } from '../../lib/queryKeys';

// The jobs board list: [key, loader] for usePagedList (and prefetchPaged). Filters are part of the key.
export const jobsListArgs = (filters = {}) => [
  qk.jobs.list(filters),
  async (page) => {
    const { data } = await jobsApi.getAll({ ...filters, page, limit: 12 });
    return { items: data.jobs || [], total: data.total, pages: data.pages };
  },
];
