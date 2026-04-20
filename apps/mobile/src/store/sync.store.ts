import { create } from 'zustand';

interface SyncState {
  isOffline: boolean;
  isSyncing: boolean;
  unpushedQueueDepth: number;
  
  setOffline: (offline: boolean) => void;
  setSyncing: (syncing: boolean) => void;
  setQueueDepth: (depth: number) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  isOffline: false,
  isSyncing: false,
  unpushedQueueDepth: 0,

  setOffline: (offline: boolean) => set({ isOffline: offline }),
  setSyncing: (syncing: boolean) => set({ isSyncing: syncing }),
  setQueueDepth: (depth: number) => set({ unpushedQueueDepth: depth }),
}));
