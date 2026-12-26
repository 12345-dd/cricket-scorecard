import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthContext.jsx';

function SessionGate({ children }) {
  const { status, resume } = useAuth();

  if (status === 'loading') {
    return (
      <p role="status" className="grid min-h-dvh place-items-center text-chalk">
        Loading…
      </p>
    );
  }
  if (status === 'unreachable') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-5">
        <h1 className="font-display text-3xl font-black">Can’t reach the server</h1>
        <p className="text-chalk">Check your connection. You’re still signed in on this device.</p>
        <button type="button" onClick={resume} className="rounded-md bg-paint px-5 py-3 font-bold text-ink">
          Try again
        </button>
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
