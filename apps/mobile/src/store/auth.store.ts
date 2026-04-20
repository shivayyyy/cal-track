import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

// All keys stored in SecureStore — purged on logout
const SECURE_KEYS = ['access_token', 'refresh_token', 'display_name'];

interface AuthState {
  accessToken: string | null;
  userId: string | null;
  displayName: string | null;
  isAuthenticated: boolean;
  hasProfile: boolean | null;
  isHydrated: boolean;

  setTokens: (access: string, refresh: string, hasProfile?: boolean, displayName?: string) => Promise<void>;
  setHasProfile: (hasProfile: boolean) => void;
  logout: () => Promise<void>;
  hydrateTokens: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  userId: null,
  displayName: null,
  isAuthenticated: false,
  hasProfile: null,
  isHydrated: false,

  setTokens: async (access: string, refresh: string, hasProfile?: boolean, displayName?: string) => {
    // Purge all stale data first, then re-write fresh session
    await Promise.all(SECURE_KEYS.map(k => SecureStore.deleteItemAsync(k)));

    await SecureStore.setItemAsync('access_token', access);
    await SecureStore.setItemAsync('refresh_token', refresh);
    if (displayName) {
      await SecureStore.setItemAsync('display_name', displayName);
    }

    set({
      accessToken: access,
      isAuthenticated: true,
      displayName: displayName ?? null,
      ...(hasProfile !== undefined ? { hasProfile } : {}),
    });
  },

  setHasProfile: (hasProfile: boolean) => set({ hasProfile }),

  logout: async () => {
    // Purge ALL session data from the device on logout
    await Promise.all(SECURE_KEYS.map(k => SecureStore.deleteItemAsync(k)));
    set({
      accessToken: null,
      userId: null,
      displayName: null,
      isAuthenticated: false,
      hasProfile: null,
    });
  },

  hydrateTokens: async () => {
    try {
      const access = await SecureStore.getItemAsync('access_token');
      const savedName = await SecureStore.getItemAsync('display_name');

      if (access) {
        set({ accessToken: access, isAuthenticated: true, displayName: savedName ?? null });

        try {
          const { apiClient } = require('../api/client');
          const { data } = await apiClient.get('/auth/me');
          const displayName = data.user?.displayName ?? data.displayName ?? null;

          // Persist the latest display name
          if (displayName) {
            await SecureStore.setItemAsync('display_name', displayName);
          }

          set({ hasProfile: data.hasProfile, displayName, isHydrated: true });
        } catch (e) {
          console.warn('Failed to fetch user profile during hydration', e);
          set({ isHydrated: true });
        }
      } else {
        set({ isHydrated: true });
      }
    } catch (error) {
      console.warn('Failed to hydrate tokens from SecureStore', error);
      set({ isHydrated: true });
    }
  },
}));
