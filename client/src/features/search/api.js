import api from '../../lib/axios';

export const searchApi = {
  query: (q, limit) => api.get('/search', { params: { q, limit } }),
};
