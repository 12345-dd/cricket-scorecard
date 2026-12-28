import { useState } from 'react';
import { ROLE, TEAM_STATUS } from '@cricket/shared';
import { Hero } from '../../components/Hero.jsx';
import { Page } from '../../components/Page.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { plural } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { FeaturedMatch } from '../matches/FeaturedMatch.jsx';
import { MATCH_CARD, MatchCard } from '../matches/MatchCard.jsx';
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
    <dl className="grid grid-cols-3 divide-x divide-white/15 border-t border-white/15 pt-2.5 xl:border-0 xl:pt-0 max-sm:short:hidden">
      {COUNTS.map(({ label, roles }) => {
        const count = tournaments.filter((item) => item.roles.some((role) => roles.includes(role))).length;
        return (
          <div key={label} className="flex flex-col-reverse items-center gap-1 px-2 sm:flex-row sm:justify-center sm:gap-3 sm:px-5">
            <dt className="text-sm font-semibold text-zinc-200">{label}</dt>
            <dd>
              <PlateText size="sm" value={String(count).padStart(2, '0')} tone={count > 0 ? 'highlight' : 'light'} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

// Large screens and tall tablets only: the matches after the featured one, and the results.
function MatchesPanel({ upcoming, results, userId }) {
  const [picked, setPicked] = useState(null);
  const tab = picked ?? (upcoming.length > 0 ? 'upcoming' : 'results');
  const matches = tab === 'upcoming' ? upcoming : results;
  return (
    <section aria-label="Matches" className="hidden min-h-0 min-w-0 flex-1 flex-col md:[@media(min-height:56rem)]:flex xl:flex">
      <Tabs
        label="Which matches"
        tone="surface"
        items={[
          { key: 'upcoming', label: 'Coming up' },
          { key: 'results', label: 'Results' },
        ]}
        value={tab}
        onChange={setPicked}
        className="mb-1"
      />
      {matches.length === 0 && <p className="px-2 py-3 text-zinc-600">{tab === 'upcoming' ? 'No other matches to play' : 'No results yet'}</p>}
      <PagedList
        key={tab}
        label={tab === 'upcoming' ? 'Matches coming up' : 'Results'}
        items={matches}
        {...MATCH_CARD}
        renderItem={(match) => <MatchCard key={match.id} match={match} tournamentId={match.tournament.id} userId={userId} />}
      />
    </section>
  );
}

export function DashboardPage() {
  usePageTitle('Dashboard');
  const { user } = useAuth();
  const { data, error, reload } = useResource('/tournaments/mine');
  const mine = useResource('/my-matches');
  const tournaments = data?.tournaments;
  const problem = error ?? mine.error;
  const ready = tournaments && mine.data;
  const { upcoming = [], results = [] } = mine.data ?? {};
  const featured = upcoming[0] ?? results[0];

  return (
    <Page title="Dashboard" hasHero>
      <Hero
        title={`Hello, ${user.name.split(/\s+/)[0]}`}
        detail={<span className="max-sm:short:hidden">{tournaments ? summary(tournaments) : '\u00a0'}</span>}
      >
        {tournaments && <Counts tournaments={tournaments} />}
      </Hero>
      {problem && !ready && <LoadError error={problem} onRetry={() => Promise.all([reload(), mine.reload()])} />}
      {!problem && !ready && <Loading />}
      {ready && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 xl:flex-row xl:gap-4">
          {featured && (
            <>
              <ul aria-label="Featured match" className="grid shrink-0 auto-rows-[7.75rem] xl:hidden">
                <MatchCard match={featured} tournamentId={featured.tournament.id} userId={user.id} />
              </ul>
              <FeaturedMatch match={featured} tournamentId={featured.tournament.id} userId={user.id} className="hidden w-80 shrink-0 xl:flex 2xl:w-100" />
              <MatchesPanel upcoming={upcoming.slice(1)} results={results} userId={user.id} />
            </>
          )}
          <section aria-labelledby="tournaments" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <h2 id="tournaments" className={`text-lg font-extrabold text-ink-950 max-sm:short:sr-only ${featured ? 'xl:mb-1 xl:flex xl:h-12 xl:items-center' : ''}`}>
              Your tournaments
            </h2>
            <TournamentList tournaments={tournaments} />
          </section>
        </div>
      )}
    </Page>
  );
}
