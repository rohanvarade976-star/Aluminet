import api from '../../lib/axios';

export const notificationApi = {
  getAll: (p) => api.get('/notifications', { params: p }),
  markAllRead: () => api.put('/notifications/read-all'),
  markRead: (id) => api.put(`/notifications/${id}/read`),
  delete: (id) => api.delete(`/notifications/${id}`),
};
