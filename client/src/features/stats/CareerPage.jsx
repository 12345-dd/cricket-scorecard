import { Hero } from '../../components/Hero.jsx';
import { Page } from '../../components/Page.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { Stage } from '../../components/Stage.jsx';
import { plural } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { PlayerNumbers } from './PlayerNumbers.jsx';

function Headline({ stats }) {
  const numbers = [['Matches', stats.matches], ['Runs', stats.batting.runs], ['Wickets', stats.bowling.wickets]];
  return (
    <dl className="flex gap-6 max-sm:justify-between sm:gap-9">
      {numbers.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse items-center leading-none max-sm:flex-row-reverse max-sm:items-baseline max-sm:gap-1.5">
          <dt className="text-sm text-zinc-200 sm:mt-1">{label}</dt>
          <dd className="text-2xl font-extrabold text-white tabular-nums [text-shadow:0_0_1.5rem_color-mix(in_oklab,var(--highlight-400)_65%,transparent)] sm:text-4xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// The user's own record, from every tournament where a squad place is linked to their account.
export function CareerPage() {
  usePageTitle('My cricket');
  const { data, error, reload } = useResource('/career');
  const tournaments = new Set(data?.games.map(({ tournament }) => tournament.id)).size;
  return (
    <Page title="My cricket" hasHero>
      <Hero title="My cricket" detail={tournaments > 0 ? `Your record from ${plural(tournaments, 'tournament')}` : 'Your record, from every tournament you play'}>
        {data?.games.length > 0 && <Headline stats={data.stats} />}
      </Hero>
      {!data && (error ? <LoadError error={error} onRetry={reload} /> : <Loading />)}
      {data && data.games.length === 0 && (
        <Stage as="section" aria-label="No matches yet" className="flex-1 gap-3 px-5">
          <h2 className="font-display text-3xl leading-tight font-black">{data.isLinked ? 'Your first match is still to come' : 'Claim your name'}</h2>
          <p className="max-w-md text-zinc-200">
            {data.isLinked
              ? 'Your runs, wickets and catches appear here as soon as a match is finished.'
              : 'Ask your captain or the organizer for your stats link, and open it once. If you run the team yourself, tap your name in it and choose “This is me”.'}
          </p>
        </Stage>
      )}
      {data?.games.length > 0 && <PlayerNumbers stats={data.stats} games={data.games} showTournament />}
    </Page>
  );
}
