import { useState } from 'react';
import { Link } from 'react-router';
import { ROLE, TEAM_STATUS } from '@cricket/shared';
import { Button, buttonClass } from '../../components/Button.jsx';
import { LoadError } from '../../components/PageState.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { placeAndDate } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';

const COUNTS = [
  { label: 'Organising', roles: [ROLE.ORGANIZER] },
  { label: 'Scoring', roles: [ROLE.SCORER] },
  { label: 'Playing', roles: [ROLE.CAPTAIN, ROLE.PLAYER] },
];

const TEAM_NOTE = {
  [TEAM_STATUS.PENDING]: 'waiting for approval',
  [TEAM_STATUS.APPROVED]: 'approved',
  [TEAM_STATUS.REJECTED]: 'not approved',
};

function RoleCounts({ tournaments }) {
  return (
    <dl aria-busy={!tournaments} className="mt-10 grid grid-cols-3 border-y-2 border-rail">
      {COUNTS.map(({ label, roles }) => {
        const count = tournaments?.filter((item) => item.roles.some((role) => roles.includes(role))).length;
        return (
          <div key={label} className="flex flex-col items-center gap-3 border-rail py-5 not-first:border-l-2 sm:flex-row sm:justify-between sm:px-5">
            <dt className="font-bold sm:text-xl">{label}</dt>
            <dd>
              <PlateText
                size="md"
                value={tournaments ? String(count).padStart(2, '0') : '  '}
                tone={count ? 'paint' : 'plate'}
              />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function TournamentList({ tournaments }) {
  if (tournaments.length === 0) {
    return (
      <p className="mt-4 max-w-prose text-lg text-chalk">
        None yet. Create one, or open the invite link an organizer sent you to enter a team.
      </p>
    );
  }
  return (
    <ul className="mt-4 border-b-2 border-rail">
      {tournaments.map(({ id, name, roles, myTeam, ...details }) => (
        <li key={id} className="border-t-2 border-rail">
          <Link to={`/tournaments/${id}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-1 py-5 hover:bg-board-deep">
            <span className="min-w-0">
              <span className="block text-xl font-bold break-words underline-offset-4">{name}</span>
              <span className="text-chalk">{placeAndDate(details)}</span>
            </span>
            <span className="font-semibold">
              {[
                roles.includes(ROLE.ORGANIZER) && 'Organizer',
                myTeam && `${myTeam.name}, ${TEAM_NOTE[myTeam.status]}`,
              ]
                .filter(Boolean)
                .join(' and ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AccountSection() {
  const { user, logOut } = useAuth();
  const [error, setError] = useState('');

  const signOutEverywhere = () =>
    logOut({ everywhere: true }).catch((failure) => setError(failure.message));

  return (
    <section aria-labelledby="account" className="mt-16 pb-14">
      <h2 id="account" className="font-display text-2xl font-black">
        Your account
      </h2>
      <p className="mt-3 font-semibold break-words">{user.name}</p>
      <p className="break-all text-chalk">{user.email}</p>
      <Button variant="outline" onClick={signOutEverywhere} className="mt-5">
        Log out on all devices
      </Button>
      <p role="alert" className="mt-3 font-semibold text-paint empty:hidden">
        {error}
      </p>
    </section>
  );
}

export function DashboardPage() {
  usePageTitle('Dashboard');
  const { user } = useAuth();
  const { data, error, reload } = useResource('/tournaments/mine');

  return (
    <main className="pt-10 sm:pt-14">
      <h1 className="font-display text-4xl leading-tight font-black tracking-tight break-words sm:text-6xl">
        Hello, {user.name.split(/\s+/)[0]}
      </h1>

      {error && !data ? (
        <LoadError error={error} onRetry={reload} />
      ) : (
        <>
          <RoleCounts tournaments={data?.tournaments} />
          <section aria-labelledby="tournaments" className="mt-12">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 id="tournaments" className="font-display text-3xl font-black">
                Your tournaments
              </h2>
              <Link to="/tournaments/new" className={buttonClass('paint')}>
                Create a tournament
              </Link>
            </div>
            {data && <TournamentList tournaments={data.tournaments} />}
          </section>
        </>
      )}

      <AccountSection />
    </main>
  );
}
