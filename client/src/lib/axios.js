import axios from 'axios';
import { refreshAccessToken } from './tokenRefresh';
import { clearQueryCache } from './queryClient';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

// Attach access token to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auth endpoints that legitimately return 401 (e.g. wrong password) should never trigger token refresh or reload
const AUTH_SKIP_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/forgot-password', '/auth/reset-password'];

// Auto-refresh on 401. refreshAccessToken also updates the auth store, so the socket gets the new token.
api.interceptors.response.use(
  res => res,
  async err => {
    const original = err.config || {};
    const url = original.url || '';
    const isAuthRequest = AUTH_SKIP_REFRESH.some((path) => url.includes(path));

    if (err.response?.status === 401 && !original._retry && !isAuthRequest) {
      original._retry = true;
      try {
        const accessToken = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        clearQueryCache(); // the session is over: drop the cached data too
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(err);
  }
);

export default api;
