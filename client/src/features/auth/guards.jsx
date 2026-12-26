import { Navigate, Outlet, useLocation } from 'react-router';
import { Button } from '../../components/Button.jsx';
import { Logo } from '../../components/Logo.jsx';
import { useAuth } from './AuthContext.jsx';

function SessionGate({ children }) {
  const { status, resume } = useAuth();

  if (status === 'loading') {
    return (
      <div role="status" className="inside grid h-dvh place-items-center">
        <span className="motion-safe:animate-pulse">
          <Logo />
        </span>
        <span className="sr-only">Loading…</span>
      </div>
    );
  }
  if (status === 'unreachable') {
    return (
      <main className="inside mx-auto flex h-dvh max-w-md flex-col items-start justify-center gap-4 px-5">
        <h1 className="font-display text-3xl font-black text-ink-950">Can’t reach the server</h1>
        <p>Check your connection. You’re still signed in on this device.</p>
        <Button onClick={resume}>Try again</Button>
      </main>
    );
  }
  return children;
}

function MembersOnly() {
  const { user, choseToLeave } = useAuth();
  const { pathname } = useLocation();
  if (user) return <Outlet />;
  // After logging out, the next person to log in should not land on this page.
  return <Navigate to="/login" replace state={choseToLeave ? null : { from: pathname }} />;
}

function VisitorsOnly() {
  const { user } = useAuth();
  const { state } = useLocation();
  return user ? <Navigate to={state?.from ?? '/dashboard'} replace /> : <Outlet />;
}

// For pages that work with or without an account.
export const SessionLoaded = () => (
  <SessionGate>
    <Outlet />
  </SessionGate>
);

export const RequireUser = () => (
  <SessionGate>
    <MembersOnly />
  </SessionGate>
);

export const RequireVisitor = () => (
  <SessionGate>
    <VisitorsOnly />
  </SessionGate>
);
