import type { ReactNode } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useAuthStore } from '../../store/authStore';
import { SyncStatus } from '../sync/SyncStatus';
import { BookOpen, Moon, Sun, LogOut, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function AppLayout({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    logout();
    navigate('/login');
  };

  const isActive = (path: string) =>
    location.pathname === path || (path === '/entries' && location.pathname === '/');

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-4">
          {/* Left: brand + nav */}
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2 font-bold text-foreground hover:opacity-80 transition-opacity"
            >
              <BookOpen className="h-5 w-5 text-primary" />
              <span className="hidden sm:inline">Secure Diary</span>
            </Link>

            <nav className="flex items-center gap-1" aria-label="Primary">
              <Link to="/entries">
                <Button
                  variant={isActive('/entries') ? 'secondary' : 'ghost'}
                  size="sm"
                >
                  Entries
                </Button>
              </Link>
              <Link to="/settings/encryption">
                <Button
                  variant={isActive('/settings/encryption') ? 'secondary' : 'ghost'}
                  size="sm"
                  className="gap-1.5"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Backup
                </Button>
              </Link>
            </nav>
          </div>

          {/* Right: sync + theme + logout */}
          <div className="flex items-center gap-2">
            <SyncStatus />

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-8 w-8"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        {children}
      </main>
    </div>
  );
}
