import { useMemo, useReducer } from 'react';
import { Link } from 'react-router';
import { buttonClass } from '../../components/Button.jsx';
import { Logo } from '../../components/Logo.jsx';
import { Stadium } from '../../components/Stadium.jsx';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { BallDot } from '../live/BallDot.jsx';
import { buildCommentary } from '../live/commentary.js';
import { FeedCard } from '../live/FeedCard.jsx';
import { buildScorecard } from '../matches/scorecard.js';
import { useMoments } from '../overlay/useMoments.js';
import { ballLabel } from '../scoring/ball.js';
import { CrowdSide } from './CrowdSide.jsx';
import { demoMatch, demoReducer, newDemo } from './demo.js';
import './demo.css';
import { ScorerSide } from './ScorerSide.jsx';

const Label = ({ children }) => <h2 className="mb-2 text-center font-bold text-white max-lg:sr-only short:mb-1">{children}</h2>;

// The seam of a cricket ball, between the two halves.
const Seam = () => (
  <svg aria-hidden="true" className="h-full w-6 max-lg:hidden">
    <path d="M12 0V2000" className="stroke-highlight-400" strokeWidth="2" />
    <path d="M12 6V2000" className="stroke-white/80" strokeWidth="18" strokeDasharray="3 13" />
  </svg>
);

// What visitors see first: a match they can score, next to what everyone else would see.
export function LandingPage() {
  usePageTitle('Live cricket scoring');
  const [{ history, taps }, dispatch] = useReducer(demoReducer, null, newDemo);
  const log = history.at(-1);
  const match = useMemo(() => demoMatch(log), [log]);
  const parts = useMemo(() => buildScorecard(match, log), [match, log]);
  const items = useMemo(() => buildCommentary(match, parts), [match, parts]);
  const innings = parts[0][1];
  const moment = useMoments(match, parts);
  // On lower screens the score takes the whole half.
  const hasFeed = useMediaQuery('(min-width: 64rem) and (min-height: 48rem), (min-height: 58rem)');
  // An undo throws nothing.
  const lastEntry = log.findLast(({ id, event }) => id.startsWith(`t${taps}-`) && event.type === 'DELIVERY');
  const thrown = lastEntry && innings.overs.flatMap(({ balls }) => balls).find(({ id }) => id === lastEntry.id);

  return (
    <div className="inside relative isolate flex h-dvh flex-col overflow-hidden bg-panel">
      <Stadium className="w-full opacity-25" />
      <header className="on-primary flex shrink-0 items-center justify-between gap-3 px-3 py-2 sm:px-6 sm:py-3 short:py-2">
        <span className="sm:hidden">
          <Logo onPrimary showName={false} />
        </span>
        <span className="max-sm:hidden">
          <Logo onPrimary />
        </span>
        <nav aria-label="Account" className="flex gap-2">
          <Link to="/login" className="inline-flex min-h-11 items-center rounded-control px-4 font-bold text-white ring-1 ring-white/40 ring-inset hover:bg-white/10">
            Log in
          </Link>
          <Link to="/signup" className={buttonClass('accent')}>
            Create account
          </Link>
        </nav>
      </header>
      <main className="mx-auto flex min-h-0 w-full max-w-[96rem] flex-1 flex-col gap-2.5 overflow-y-auto px-3 pb-3 sm:gap-4 sm:px-6 sm:pb-6 short:gap-2 short:pb-3">
        <div className="on-primary shrink-0 text-center text-white">
          <h1 className="font-display text-xl leading-tight font-black sm:text-4xl lg:text-5xl short:text-xl short:lg:text-3xl">Score a ball. Everyone sees it.</h1>
          <p className="mt-1 text-zinc-200 max-sm:text-sm sm:text-lg max-lg:short:hidden short:mt-0.5 short:text-base">Two overs left and it’s close. Tap a run to try it, no account needed.</p>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col gap-2.5 flat:h-140 flat:flex-none sm:gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-5">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col max-lg:order-2">
            <Label>You score</Label>
            <ScorerSide match={match} innings={innings} canUndo={history.length > 1} onBall={(event) => dispatch({ type: 'ball', event })} onUndo={() => dispatch({ type: 'undo' })} onRestart={() => dispatch({ type: 'restart' })} />
          </div>
          <Seam />
          <div className="flex min-h-0 min-w-0 flex-col max-lg:shrink-0 max-lg:order-1">
            <Label>Everyone sees</Label>
            <CrowdSide match={match} innings={innings} moment={moment} isLarge={!hasFeed} className={hasFeed ? 'shrink-0 lg:min-h-56' : 'max-lg:shrink-0 lg:flex-1'} />
            {hasFeed && (
              <div className="mt-4 flex min-h-0 flex-1 flex-col max-lg:h-72 max-lg:flex-none short:mt-2.5">
                <FeedCard items={items} className="flex-1" />
              </div>
            )}
          </div>
          {thrown && (
            <span key={taps} aria-hidden="true" className="thrown pointer-events-none absolute inset-0 z-10 place-items-center">
              <BallDot label={ballLabel(thrown)} className="size-12! text-lg! shadow-lg" />
            </span>
          )}
        </div>
      </main>
    </div>
  );
}
