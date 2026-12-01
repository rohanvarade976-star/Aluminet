import api from '../../lib/axios';

export const mentorApi = {
  getAll: (p) => api.get('/mentors', { params: p }),
  getMatches: () => api.get('/mentors/matches'),
  getSessions: (p) => api.get('/mentors/sessions', { params: p }),
  bookSession: (d) => api.post('/mentors/sessions', d),
  updateSession: (id, d) => api.put(`/mentors/sessions/${id}`, d),
};
