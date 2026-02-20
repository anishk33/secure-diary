import { useState, useEffect, useCallback } from 'react';
import { syncService } from '../services/syncService';
import { useAuthStore } from '../store/authStore';

export interface SyncStatus {
  isSyncing: boolean;
  lastSync: Date | null;
  error: string | null;
  isOnline: boolean;
}

export function useSync() {
  const [status, setStatus] = useState<SyncStatus>({
    isSyncing: false,
    lastSync: null,
    error: null,
    isOnline: navigator.onLine,
  });

  const { isAuthenticated } = useAuthStore();

  useEffect(() => {
    const handleOnline = () => setStatus((s) => ({ ...s, isOnline: true }));
    const handleOffline = () => setStatus((s) => ({ ...s, isOnline: false }));

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const sync = useCallback(async () => {
    if (!isAuthenticated || !status.isOnline) {
      return;
    }

    setStatus((s) => ({ ...s, isSyncing: true, error: null }));

    try {
      const result = await syncService.sync();
      setStatus({
        isSyncing: false,
        lastSync: new Date(),
        error: null,
        isOnline: navigator.onLine,
      });
      return result;
    } catch (err: unknown) {
      const error = err as Error;
      setStatus({
        isSyncing: false,
        lastSync: null,
        error: error.message || 'Sync failed',
        isOnline: navigator.onLine,
      });
      throw error;
    }
  }, [isAuthenticated, status.isOnline]);

  // Auto-sync effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;

    if (isAuthenticated && status.isOnline) {
      // Sync on mount/online
      // Use void to indicate we're not using the promise here to satisfy some linters
      // and wrap in effect-safe pattern
      const runSync = async () => {
        try {
          await sync();
        } catch {
          // Errors are handled inside sync and status is updated
        }
      };

      runSync();

      // Poll every 5 minutes
      interval = setInterval(runSync, 5 * 60 * 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAuthenticated, status.isOnline, sync]);

  return {
    ...status,
    sync,
  };
}
