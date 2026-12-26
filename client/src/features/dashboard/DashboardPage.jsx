import { useCallback, useEffect, useState } from 'react';
import { PlateText } from '../../components/PlateText.jsx';
import { request } from '../../lib/api.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from '../auth/AuthContext.jsx';

const ROLES = [
  { key: 'organising', label: 'Organising', detail: 'Tournaments you run' },
  { key: 'scoring', label: 'Scoring', detail: 'Tournaments you score for' },
  { key: 'playing', label: 'Playing', detail: 'Tournaments you play in' },
];

function useMyRoles() {
  const [state, setState] = useState({ roles: null, error: '' });

  const load = useCallback(async () => {
    setState({ roles: null, error: '' });
    try {
      const { roles } = await request('GET', '/tournaments/my-roles');
      setState({ roles, error: '' });
    } catch (error) {
      setState({ roles: null, error: error.message });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, load };
}

function AccountSection() {
  const { user, logOut } = useAuth();
  const [error, setError] = useState('');

  const signOutEverywhere = () =>
    logOut({ everywhere: true }).catch((failure) => setError(failure.message));

  return (
    <section aria-labelledby="account" className="mt-14 pb-14">
      <h2 id="account" className="font-display text-2xl font-black">
        Your account
      </h2>
      <p className="mt-3 font-semibold break-words">{user.name}</p>
      <p className="break-all text-chalk">{user.email}</p>
      <button
        type="button"
        onClick={signOutEverywhere}
        className="mt-5 rounded-md border-2 border-rail px-4 py-2.5 font-semibold hover:bg-board-deep"
      >
        Log out on all devices
      </button>
      <p role="alert" className="mt-3 font-semibold text-paint empty:hidden">
        {error}
      </p>
    </section>
  );
}

export function DashboardPage() {
  usePageTitle('Dashboard');
  const { user } = useAuth();
  const { roles, error, load } = useMyRoles();
  const isNew = roles && Object.values(roles).every((count) => count === 0);

  return (
    <main className="pt-10 sm:pt-14">
      <h1 className="font-display text-4xl leading-tight font-black tracking-tight break-words sm:text-6xl">
        Hello, {user.name.split(/\s+/)[0]}
      </h1>
      <p role="status" className="mt-3 max-w-prose text-lg text-chalk">
        {isNew && 'You’re not in a tournament yet. When you are, it will count on this board.'}
      </p>

      {error ? (
        <div role="alert" className="mt-8 rounded-md bg-board-deep p-5">
          <p className="font-semibold">{error}</p>
          <button type="button" onClick={load} className="mt-4 rounded-md bg-paint px-5 py-2.5 font-bold text-ink">
            Try again
          </button>
        </div>
      ) : (
        <dl aria-busy={!roles} className="mt-8 border-b-2 border-rail">
          {ROLES.map(({ key, label, detail }) => (
            <div key={key} className="flex items-center justify-between gap-4 border-t-2 border-rail py-4 sm:py-5">
              <dt>
                <span className="block text-xl font-bold sm:text-2xl">{label}</span>
                <span className="text-chalk">{detail}</span>
              </dt>
              <dd>
                <PlateText
                  value={roles ? String(roles[key]).padStart(2, '0') : '  '}
                  tone={roles?.[key] ? 'paint' : 'plate'}
                />
              </dd>
            </div>
          ))}
        </dl>
      )}

      <AccountSection />
    </main>
  );
}
