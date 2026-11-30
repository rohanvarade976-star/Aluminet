import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

// The auth store registers itself here, so a refreshed token reaches Zustand (and through it
// the socket) without this module importing the store (the store imports the API layer).
let onTokenRefreshed = null;
export const setTokenListener = (fn) => { onTokenRefreshed = fn; };

let inflight = null;

/**
 * Exchange the stored refresh token for a new access token (single-flight: concurrent callers
 * share one request, because the server rotates the refresh token on every use).
 * Saves both tokens to localStorage, tells the auth store, and resolves with the new access token.
 * Rejects if there is no refresh token or the server refuses it.
 */
export function refreshAccessToken() {
  if (!inflight) {
    inflight = (async () => {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) throw new Error('No refresh token');
      const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      onTokenRefreshed?.(data.accessToken);
      return data.accessToken;
    })().finally(() => { inflight = null; });
  }
  return inflight;
}
