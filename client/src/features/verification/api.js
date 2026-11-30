import api from '../../lib/axios';

export const verificationApi = {
  getMyStatus: () => api.get('/verification/me'),
  submit: (fd) => api.post('/verification/submit', fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
  getAll: (status) => api.get(`/verification/all?status=${status}`),
  review: (id, d) => api.put(`/verification/${id}/review`, d),
  // a private document, fetched with the login token and returned as a blob
  getDocument: (id, field) => api.get(`/verification/${id}/file/${field}`, { responseType: 'blob' }),
};
