import { forumApi } from './api';
import { qk } from '../../lib/queryKeys';

export const forumListArgs = (filters = {}) => [
  qk.forum.list(filters),
  async (page) => {
    const { data } = await forumApi.getPosts({ ...filters, page, limit: 15 });
    return { items: data.posts || [], total: data.total, pages: data.pages };
  },
];

// The latest few discussions on the student dashboard
export const recentPostsQuery = (limit = 3) => ({
  queryKey: qk.forum.list({ view: 'dashboard', limit }),
  queryFn: () => forumApi.getPosts({ limit }).then(r => r.data.posts || []),
});
