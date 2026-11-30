import api from '../../lib/axios';

export const chatApi = {
  getRooms: () => api.get('/chat/rooms'),
  getMessages: (room, p) => api.get(`/chat/rooms/${room}`, { params: p }),
  deleteMessage: (id) => api.delete(`/chat/messages/${id}`),
};
