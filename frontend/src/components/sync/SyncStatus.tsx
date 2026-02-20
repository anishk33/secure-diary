import { useSync } from '../../hooks/useSync';
import { useAuthStore } from '../../store/authStore';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function SyncStatus() {
  const { isSyncing, lastSync, error, isOnline, sync } = useSync();
  const { isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return null;
  }

  const formatLastSync = (date: Date | null) => {
    if (!date) return 'Never';
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      {/* Online/offline dot */}
      <span
        className={`inline-block h-2 w-2 rounded-full flex-shrink-0 ${isOnline ? 'bg-emerald-500' : 'bg-red-500'
          }`}
        aria-label={isOnline ? 'Online' : 'Offline'}
      />

      {isOnline && (
        <>
          {lastSync && (
            <span className="hidden md:inline whitespace-nowrap">
              {formatLastSync(lastSync)}
            </span>
          )}
          {error && (
            <span className="text-destructive hidden md:inline" role="alert">
              Sync error
            </span>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={sync}
            disabled={isSyncing}
            aria-label="Sync now"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          </Button>
        </>
      )}
    </div>
  );
}
