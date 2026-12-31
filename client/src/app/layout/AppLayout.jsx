import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Outlet, useMatch } from 'react-router';
import { FormError } from '../../components/PageState.jsx';
import { useAuth } from '../../features/auth/AuthContext.jsx';
import { UnsentNotice } from '../../features/scoring/UnsentNotice.jsx';
import { BottomNav } from './BottomNav.jsx';
import { Sidebar } from './Sidebar.jsx';

const COLLAPSED_KEY = 'sidebar-collapsed';

export function AppLayout() {
  const { logOut } = useAuth();
  // Scoring needs the whole of a phone's screen, and no other buttons to hit by accident.
  const scoring = useMatch('/tournaments/:tournamentId/matches/:matchId/score');
  const [error, setError] = useState('');
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');

  function toggle() {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '0' : '1');
    setCollapsed(!collapsed);
  }

  return (
    <div className="inside flex h-dvh">
      <Sidebar
        collapsed={collapsed}
        onToggle={toggle}
        onLogOut={() => logOut().catch((failure) => setError(failure.message))}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <FormError>{error}</FormError>
        {!scoring && <UnsentNotice />}
        <main className="min-h-0 flex-1">
          <Outlet />
        </main>
        {!scoring && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            aria-label="Refresh page"
            title="Refresh"
            className="fixed top-3 right-3 z-40 grid size-9 place-items-center rounded-full bg-white/90 text-zinc-700 shadow-card ring-1 ring-ink-950/10 backdrop-blur-xs transition-colors hover:bg-zinc-100 lg:hidden"
          >
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        )}
        {scoring ? <div className="h-[env(safe-area-inset-bottom)]" /> : <BottomNav />}
      </div>
    </div>
  );
}
