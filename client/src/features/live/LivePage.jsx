import { Download, Share2, WifiOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { FINAL_STAGE, MATCH_STATUS, stageLabel } from '@cricket/shared';
import { IconButton } from '../../components/Button.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { PublicPage } from '../../components/PublicPage.jsx';
import { Stage } from '../../components/Stage.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { matchTime, plural } from '../../lib/format.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { MatchBanner } from '../matches/MatchBanner.jsx';
import { methodText, resultText, scoreText, tossSummary } from '../matches/score.js';
import { InningsCards, StandoutsCard, useIsLarge } from '../matches/Scorecard.jsx';
import { buildScorecard } from '../matches/scorecard.js';
import { ShareDialog } from '../matches/ShareDialog.jsx';
import { Sides } from '../matches/Sides.jsx';
import { ChartPanel } from './Charts.jsx';
import { buildCommentary } from './commentary.js';
import { FeedCard } from './FeedCard.jsx';
import { csvName, downloadCsv, matchCsv } from './matchCsv.js';
import { NowCard } from './NowCard.jsx';
import { useLiveMatch } from './useLiveMatch.js';

const LARGE_VIEWS = [
  { key: 'live', label: 'Live' },
  { key: 'scorecard', label: 'Scorecard' },
  { key: 'charts', label: 'Charts' },
];
const SMALL_VIEWS = [
  { key: 'live', label: 'Live' },
  { key: 'balls', label: 'Balls' },
  { key: 'batting', label: 'Batting' },
  { key: 'bowling', label: 'Bowling' },
  { key: 'charts', label: 'Charts' },
];
const CHART_TABS = [
  { key: 'worm', label: 'Worm' },
  { key: 'overs', label: 'Manhattan' },
  { key: 'numbers', label: 'Numbers' },
];

// innings: the one being played, or null before the first ball.
function headline(match, innings) {
  if (match.result) return resultText(match.result, match);
  if (!innings) return match.toss ? tossSummary(match) : 'Waiting for the toss';
  const team = match[innings.side].shortName;
  if (innings.target) return `${team} need ${plural(innings.runsNeeded, 'run')} from ${plural(innings.ballsRemaining, 'ball')}${methodText(innings.revised)}`;
  if (innings.superOver) return `Super over: ${team} are batting`;
  return tossSummary(match);
}

function subline(match) {
  const { name, venue } = match.tournament;
  if (match.stage === FINAL_STAGE && match.result?.winner) return `Champions of ${name}`;
  return [name, match.stage ? stageLabel(match.stage) : `Match ${match.number}`, venue].filter(Boolean).join(', ');
}

// Before the toss. The page moves on by itself.
function Waiting({ match }) {
  const { rules } = match;
  const facts = [plural(rules.oversPerInnings, 'over'), `${rules.playersPerSide} a side`, match.tournament.venue].filter(Boolean);
  return (
    <Stage className="flex-1 gap-4 px-5 py-4 short:gap-2.5">
      <h2 className="font-display text-3xl leading-tight font-black sm:text-5xl short:text-2xl">{match.isAbandoned ? 'Match abandoned' : match.playsOn ? 'See you at the ground' : 'Day to be announced'}</h2>
      {match.playsOn && <p className="text-lg font-extrabold text-highlight-400 sm:text-2xl">{matchTime(match)}</p>}
      <ul className="flex max-w-full flex-wrap justify-center gap-2">
        {facts.map((fact) => (
          <li key={fact} className="max-w-full truncate rounded-full bg-white/12 px-4 py-1.5 font-semibold">
            {fact}
          </li>
        ))}
      </ul>
      <p className="max-w-md text-zinc-200">{match.isAbandoned ? 'It was called off before a ball was bowled, so there is no result.' : 'Keep this page open. The score starts here by itself.'}</p>
    </Stage>
  );
}

function LargeView({ view, match, parts, innings, items }) {
  const [side, setSide] = useState('overs');
  if (view === 'scorecard') return <InningsCards match={match} parts={parts} />;
  if (view === 'charts') {
    return (
      <div className="flex min-h-0 flex-1 gap-4 max-xl:flex-col short:gap-2.5">
        <ChartPanel kind="worm" match={match} parts={parts} />
        <ChartPanel kind={side} match={match} parts={parts} tabs={<Tabs label="Runs in each over" items={CHART_TABS.slice(1)} value={side} onChange={setSide} />} />
      </div>
    );
  }
  return (
    <div className="grid min-h-0 flex-1 gap-4 max-xl:grid-rows-[5fr_4fr] xl:grid-cols-[1.3fr_1fr] short:gap-2.5">
      <div className="flex min-h-0 min-w-0 flex-col gap-4 short:gap-2.5">
        {match.result ? <StandoutsCard match={match} parts={parts} className="h-46 shrink-0 max-xl:h-32 short:h-38" /> : <NowCard match={match} innings={innings} className="shrink-0" />}
        <ChartPanel kind="worm" match={match} parts={parts} />
      </div>
      <FeedCard items={items} />
    </div>
  );
}

function SmallView({ view, match, parts, innings, items, banner }) {
  // Whether the worm fits below. While play goes on, phones need more height for the players.
  const hasRoom = useMediaQuery(match.result ? '(min-height: 42rem)' : '(min-height: 52rem), (min-width: 40rem) and (min-height: 42rem)');
  const [chart, setChart] = useState('worm');
  if (view === 'balls') return <FeedCard items={items} className="flex-1" />;
  if (view === 'charts') {
    return <ChartPanel kind={chart} match={match} parts={parts} tabs={<Tabs label="Charts" items={CHART_TABS} value={chart} onChange={setChart} />} />;
  }
  if (view !== 'live') return <InningsCards match={match} parts={parts} view={view} />;
  return (
    <>
      {banner}
      {!match.result && <NowCard match={match} innings={innings} className={hasRoom ? 'shrink-0' : 'flex-1'} />}
      {match.result && <StandoutsCard match={match} parts={parts} className={hasRoom ? 'h-42 shrink-0 sm:h-32' : 'flex-1'} />}
      {hasRoom && <ChartPanel kind="worm" match={match} parts={parts} />}
    </>
  );
}

// The page people open from a shared link, without an account. It follows the match as it is scored.
export function LivePage() {
  const { matchId } = useParams();
  const { match: latest, log, error, isConnected, reload } = useLiveMatch(matchId);
  // Between the toss and the first batters there is no score to show.
  const match = useMemo(() => (latest?.status === MATCH_STATUS.TOSS ? { ...latest, score: [] } : latest), [latest]);
  const [view, setView] = useState('live');
  const [isSharing, setIsSharing] = useState(false);
  const isLarge = useIsLarge();
  const isWide = useMediaQuery('(min-width: 80rem)');

  const parts = useMemo(() => (match?.toss && match.score.length > 0 ? buildScorecard(match, log) : null), [match, log]);
  const items = useMemo(() => (parts ? buildCommentary(match, parts) : []), [match, parts]);
  // The innings being played. In the break, the one about to start.
  const innings = parts?.at(-1).findLast(({ started }) => started) ?? null;
  const now = innings && `${match[innings.side].shortName} ${scoreText(innings)}`;
  usePageTitle(match ? [now, `${match.home.shortName} v ${match.away.shortName}`].filter(Boolean).join(', ') : 'Live score');

  if (!match) return <PublicPage isWide>{error ? <LoadError error={error} onRetry={error.status === 404 ? undefined : reload} /> : <Loading />}</PublicPage>;

  const hasStarted = Boolean(parts);
  const views = isLarge ? LARGE_VIEWS : SMALL_VIEWS;
  const shown = views.some(({ key }) => key === view) ? view : view === 'charts' ? 'charts' : isLarge && view !== 'balls' ? 'scorecard' : 'live';
  const tabs = hasStarted && <Tabs label="Match" tone={isWide ? 'card' : 'surface'} items={views} value={shown} onChange={setView} />;
  const banner = <MatchBanner match={match} slim={Boolean(match.toss)} headline={headline(match, innings)} subline={subline(match)} />;
  const props = { view: shown, match, parts, innings, items };

  return (
    <PublicPage
      isWide
      nav={isWide && tabs}
      actions={
        <>
          {!isConnected && !match.result && (
            <p role="status" className="flex items-center gap-1.5 rounded-full bg-highlight-300 px-3 py-1 text-sm font-bold text-ink-950">
              <WifiOff size={15} aria-hidden="true" /> Reconnecting
            </p>
          )}
          {hasStarted && <IconButton icon={Download} label="Download for a spreadsheet (CSV)" onClick={() => downloadCsv(csvName(match), matchCsv(match, parts))} />}
          <IconButton icon={Share2} label="Share" variant="primary" onClick={() => setIsSharing(true)} />
        </>
      }
    >
      <p role="status" className="sr-only">
        {items[0] && [items[0].title, items[0].text, items[0].score].filter(Boolean).join('. ')}
      </p>
      {!isWide && tabs}
      {hasStarted ? (
        <>
          {isLarge && banner}
          {isLarge ? <LargeView {...props} /> : <SmallView {...props} banner={banner} />}
        </>
      ) : (
        <>
          {banner}
          {match.toss ? <Sides match={match} /> : <Waiting match={match} />}
        </>
      )}
      {isSharing && <ShareDialog match={match} showOpen={false} onClose={() => setIsSharing(false)} />}
    </PublicPage>
  );
}
