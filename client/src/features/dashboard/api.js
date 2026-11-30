import api from '../../lib/axios';

export const adminApi = {
  getStats: () => api.get('/admin/stats'),
  getUsers: (p) => api.get('/admin/users', { params: p }),
  updateUser: (id, d) => api.put(`/admin/users/${id}`, d),
  getFraudLogs: () => api.get('/admin/fraud'),
  resolveFraud: (id) => api.put(`/admin/fraud/${id}/resolve`),
};
