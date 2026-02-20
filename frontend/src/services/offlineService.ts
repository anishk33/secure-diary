export class OfflineService {
  private registration: ServiceWorkerRegistration | null = null;

  async register(): Promise<void> {
    if ('serviceWorker' in navigator) {
      try {
        this.registration = await navigator.serviceWorker.register('/sw.js');
        console.log('Service Worker registered');
      } catch (error) {
        console.error('Service Worker registration failed:', error);
      }
    }
  }

  async unregister(): Promise<void> {
    if (this.registration) {
      const success = await this.registration.unregister();
      if (success) {
        console.log('Service Worker unregistered');
      }
    }
  }

  isOnline(): boolean {
    return navigator.onLine;
  }

  async requestSync(tag: string): Promise<void> {
    if (this.registration && 'sync' in this.registration) {
      try {
        // Use type assertion for SyncManager which might not be in standard TS libs yet
        await (this.registration as ServiceWorkerRegistration & { sync: { register: (tag: string) => Promise<void> } }).sync.register(tag);
      } catch (error) {
        console.error('Background sync registration failed:', error);
      }
    }
  }

  onOnline(callback: () => void): () => void {
    window.addEventListener('online', callback);
    return () => window.removeEventListener('online', callback);
  }

  onOffline(callback: () => void): () => void {
    window.addEventListener('offline', callback);
    return () => window.removeEventListener('offline', callback);
  }
}

export const offlineService = new OfflineService();
