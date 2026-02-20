import { useState, useEffect } from 'react';
import { offlineService } from '../services/offlineService';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const unsubscribeOnline = offlineService.onOnline(() => setIsOnline(true));
    const unsubscribeOffline = offlineService.onOffline(() => setIsOnline(false));

    return () => {
      unsubscribeOnline();
      unsubscribeOffline();
    };
  }, []);

  return isOnline;
}
