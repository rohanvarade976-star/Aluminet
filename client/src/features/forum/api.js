import api from '../../lib/axios';

export const forumApi = {
  getPosts: (p) => api.get('/forum', { params: p }),
  getPost: (id) => api.get(`/forum/${id}`),
  createPost: (d) => api.post('/forum', d),
  addReply: (id, content) => api.post(`/forum/${id}/replies`, { content }),
  upvote: (id) => api.post(`/forum/${id}/upvote`),
  deletePost: (id) => api.delete(`/forum/${id}`),
};
