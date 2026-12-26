import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { useAuth } from '../features/auth/AuthContext.jsx';

export function AppLayout() {
  const { logOut } = useAuth();
  const [error, setError] = useState('');

  const signOut = () => logOut().catch((failure) => setError(failure.message));

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-5">
      <header className="flex items-center justify-between gap-4 border-b-2 border-rail py-4">
        <Link to="/dashboard" className="font-display text-xl font-black">
          Cricket Scorecard
        </Link>
        <button type="button" onClick={signOut} className="rounded-md px-3 py-2 font-semibold hover:bg-board-deep">
          Log out
        </button>
      </header>
      <p role="alert" className="mt-4 rounded-md bg-leather px-4 py-3 font-semibold empty:hidden">
        {error}
      </p>
      <Outlet />
    </div>
  );
}
