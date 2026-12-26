import { ROLE, TEAM_STATUS } from '@cricket/shared';
import { Card } from '../../components/Card.jsx';
import { Hero } from '../../components/Hero.jsx';
import { Page } from '../../components/Page.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { plural } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { TournamentList } from '../tournaments/TournamentList.jsx';

const COUNTS = [
  { label: 'Organising', roles: [ROLE.ORGANIZER] },
  { label: 'Scoring', roles: [ROLE.SCORER] },
  { label: 'Playing', roles: [ROLE.CAPTAIN, ROLE.PLAYER] },
];

function summary(tournaments) {
  if (tournaments.length === 0) return 'Set up your first tournament to get started.';
  const waiting = tournaments.filter(({ myTeam }) => myTeam?.status === TEAM_STATUS.PENDING).length;
  if (waiting > 0) return `${plural(waiting, 'team')} of yours waiting for approval.`;
  return `You’re part of ${plural(tournaments.length, 'tournament')}.`;
}

function Counts({ tournaments }) {
  return (
    <dl className="grid grid-cols-3 divide-x divide-white/15 border-t border-white/15 pt-2.5 xl:border-0 xl:pt-0">
      {COUNTS.map(({ label, roles }) => {
        const count = tournaments.filter((item) => item.roles.some((role) => roles.includes(role))).length;
        return (
          <div key={label} className="flex flex-col-reverse items-center gap-1 px-2 sm:flex-row sm:justify-center sm:gap-3 sm:px-5">
            <dt className="text-sm font-semibold text-slate-200">{label}</dt>
            <dd>
              <PlateText size="sm" value={String(count).padStart(2, '0')} tone={count > 0 ? 'highlight' : 'light'} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function DashboardPage() {
  usePageTitle('Dashboard');
  const { user } = useAuth();
  const { data, error, reload } = useResource('/tournaments/mine');
  const tournaments = data?.tournaments;

  return (
    <Page title="Dashboard" hasHero>
      <Hero
        title={`Hello, ${user.name.split(/\s+/)[0]}`}
        detail={<span className="max-sm:short:hidden">{tournaments ? summary(tournaments) : '\u00a0'}</span>}
      >
        {tournaments && <Counts tournaments={tournaments} />}
      </Hero>
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {!error && !data && <Loading />}
      {tournaments && (
        <Card aria-labelledby="tournaments" className="flex min-h-0 flex-1 flex-col">
          <h2 id="tournaments" className="mb-1 px-2 text-lg font-extrabold text-ink-950 max-sm:short:sr-only">
            Your tournaments
          </h2>
          <TournamentList tournaments={tournaments} />
        </Card>
      )}
    </Page>
  );
}
