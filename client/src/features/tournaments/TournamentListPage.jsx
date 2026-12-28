import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { buttonClass } from '../../components/Button.jsx';
import { Hero } from '../../components/Hero.jsx';
import { Page } from '../../components/Page.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { plural } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { TournamentList } from './TournamentList.jsx';

function summary(tournaments) {
  const played = tournaments.reduce((total, { playedCount }) => total + playedCount, 0);
  const all = tournaments.reduce((total, { matchCount }) => total + matchCount, 0);
  return `${plural(tournaments.length, 'tournament')}, ${played} of ${plural(all, 'match', 'matches')} played`;
}

export function TournamentListPage() {
  usePageTitle('Tournaments');
  const { data, error, reload } = useResource('/tournaments/mine');
  const tournaments = data?.tournaments;

  return (
    <Page title="Tournaments" hasHero>
      <Hero
        title="Your tournaments"
        detail={tournaments?.length > 0 ? summary(tournaments) : '\u00a0'}
        aside={
          <Link to="/tournaments/new" aria-label="New tournament" className={`max-sm:size-11 max-sm:px-0 ${buttonClass('accent')}`}>
            <Plus size={18} aria-hidden="true" />
            <span className="max-sm:hidden">New tournament</span>
          </Link>
        }
      />
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {!error && !data && <Loading />}
      {tournaments && <TournamentList tournaments={tournaments} />}
    </Page>
  );
}
