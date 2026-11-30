import api from '../../lib/axios';

export const jobsApi = {
  getAll: (p) => api.get('/jobs', { params: p }),
  getOne: (id) => api.get(`/jobs/${id}`),
  create: (d) => api.post('/jobs', d),
  apply: (id) => api.post(`/jobs/${id}/apply`),
  save: (id) => api.post(`/jobs/${id}/save`),
  delete: (id) => api.delete(`/jobs/${id}`),
};
