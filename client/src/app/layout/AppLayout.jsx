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
        {scoring ? <div className="h-[env(safe-area-inset-bottom)]" /> : <BottomNav />}
      </div>
    </div>
  );
}
