import axios from 'axios';
import axiosRetry from 'axios-retry';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// We must export this function for token retrieval via Zustand without circular dependencies
let getAuthStore: () => any = () => ({ accessToken: null, logout: () => {} });
let getSyncStore: () => any = () => ({ setOffline: () => {} });

export const injectStoreGetters = (authGetter: () => any, syncGetter: () => any) => {
  getAuthStore = authGetter;
  getSyncStore = syncGetter;
};

// Ensure EXPO_PUBLIC_API_BASE_URL is set in .env
if (!process.env.EXPO_PUBLIC_API_BASE_URL) {
  console.warn('EXPO_PUBLIC_API_BASE_URL is not defined in .env! Failing over to localhost defaults.');
}

export const apiClient = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_BASE_URL || 'http://127.0.0.1:4000/v1',
  timeout: 20000, // 20s default — covers slow DB queries
  headers: {
    'Content-Type': 'application/json',
    'X-App-Version': '1.0.0',
    'X-Platform': Platform.OS,
  },
});

// ── Retry Logic for Network and 5xx errors ──────────────────────────────────
axiosRetry(apiClient, {
  retries: 3,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    return axiosRetry.isNetworkOrIdempotentRequestError(error) || error.response?.status === 503;
  },
});

// ── Request Interceptor: Attach JWT Token ───────────────────────────────────
apiClient.interceptors.request.use(async (config) => {
  const { accessToken } = getAuthStore();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Helper for Token Refreshing
async function refreshToken(): Promise<string> {
  const refresh = await SecureStore.getItemAsync('refresh_token');
  if (!refresh) throw new Error('No refresh token available');

  const res = await axios.post(`${process.env.EXPO_PUBLIC_API_BASE_URL}/auth/refresh`, {
    refreshToken: refresh,
  });

  const { accessToken, refreshToken: newRefreshToken } = res.data;
  await SecureStore.setItemAsync('access_token', accessToken);
  await SecureStore.setItemAsync('refresh_token', newRefreshToken);

  return accessToken;
}

// ── Response Interceptor: 401 handling & Offline Detection ──────────────────
apiClient.interceptors.response.use(
  (response) => {
    // If we're successful, ensure sync store knows we're online
    getSyncStore().setOffline(false);
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Detect offline state
    if (!error.response) {
      console.warn('Network unreachable — switching to Local-First Mode');
      getSyncStore().setOffline(true);
      return Promise.reject(error);
    }

    // Token Expired / Unauthorized -> Trigger Refresh Cycle once
    if (error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const newAccessToken = await refreshToken();
        // Update the Zustand store implicitly if possible, or just retry the request
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Refresh failed (e.g. refresh token expired/blacklisted)
        console.error('Session expired, logging out user.');
        getAuthStore().logout();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
