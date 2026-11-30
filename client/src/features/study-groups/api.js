import api from '../../lib/axios';

export const studyGroupApi = {
  getAll: (p) => api.get('/study-groups', { params: p }),
  getMine: () => api.get('/study-groups/mine'),
  getOne: (id) => api.get(`/study-groups/${id}`),
  create: (d) => api.post('/study-groups', d),
  join: (id) => api.post(`/study-groups/${id}/join`),
  sendMessage: (id, content) => api.post(`/study-groups/${id}/messages`, { content }),
};
