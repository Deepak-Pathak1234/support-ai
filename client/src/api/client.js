import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('supportai_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('supportai_token');
      localStorage.removeItem('supportai_user');
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  me: () => api.get('/auth/me'),
  updateProfile: (payload) => api.put('/auth/profile', payload),
};

export const chatAPI = {
  list: (params) => api.get('/conversations', { params }),
  create: (payload) => api.post('/conversations', payload),
  get: (id, since) => api.get(`/conversations/${id}`, { params: since ? { since } : {} }),
  sendMessage: (id, content) => api.post(`/conversations/${id}/messages`, { content }),
  confirmAction: (id, payload) => api.post(`/conversations/${id}/confirm`, payload),
  escalate: (id, reason) => api.post(`/conversations/${id}/escalate`, { reason }),
  resolve: (id) => api.post(`/conversations/${id}/resolve`),
  rateMessage: (id, messageId, payload) =>
    api.post(`/conversations/${id}/messages/${messageId}/rate`, payload),
};

export const ticketAPI = {
  list: (params) => api.get('/tickets', { params }),
  create: (payload) => api.post('/tickets', payload),
  get: (id) => api.get(`/tickets/${id}`),
  update: (id, payload) => api.patch(`/tickets/${id}`, payload),
  addNote: (id, note) => api.post(`/tickets/${id}/notes`, { note }),
  addReply: (id, message) => api.post(`/tickets/${id}/replies`, { message }),
};

export const orderAPI = {
  list: () => api.get('/orders'),
  getByOrderId: (orderId) => api.get(`/orders/${orderId}`),
};

export const knowledgeAPI = {
  list: () => api.get('/knowledge'),
  upload: (formData) =>
    api.post('/knowledge/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    }),
  delete: (id) => api.delete(`/knowledge/${id}`),
  search: (payload) => api.post('/knowledge/search', payload),
};

export const adminAPI = {
  analytics: () => api.get('/admin/analytics'),
  listUsers: (params) => api.get('/admin/users', { params }),
  createUser: (payload) => api.post('/admin/users', payload),
  updateUser: (id, payload) => api.patch(`/admin/users/${id}`, payload),
  getAIConfig: () => api.get('/admin/ai-config'),
  updateAIConfig: (payload) => api.put('/admin/ai-config', payload),
};

export const agentAPI = {
  dashboard: () => api.get('/agent/dashboard'),
  claimConversation: (id) => api.post(`/agent/conversations/${id}/claim`),
  summarizeConversation: (id) => api.post(`/agent/conversations/${id}/summarize`),
};

export default api;
