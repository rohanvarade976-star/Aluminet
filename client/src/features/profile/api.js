import api from '../../lib/axios';

export const userApi = {
  getProfile: (id) => api.get(`/users/${id}`),
  getSummary: () => api.get('/users/me/summary'),
  updateProfile: (d) => api.put('/users/profile', d),
  removeAvatar: () => api.delete('/users/avatar'),
  uploadAvatar: (fd) => api.post('/users/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
  search: (q, role) => api.get('/users/search', { params: { q, role } }),
};
