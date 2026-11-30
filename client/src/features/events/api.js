import api from '../../lib/axios';

export const eventApi = {
  getAll: (p) => api.get('/events', { params: p }),
  getOne: (id) => api.get(`/events/${id}`),
  create: (d) => api.post('/events', d),
  update: (id, d) => api.put(`/events/${id}`, d),
  delete: (id) => api.delete(`/events/${id}`),
  rsvp: (id) => api.post(`/events/${id}/rsvp`),
};
