import { useSyncExternalStore } from 'react';
import { syncStore } from './runtime';

// Live sync state for the badge and banners: { status: idle|offline|syncing|error|auth, pending, rejected, lastSyncedAt, lastError, storage, ... }
export default function useSyncState() {
  return useSyncExternalStore(syncStore.subscribe, syncStore.getSnapshot, syncStore.getSnapshot);
}
