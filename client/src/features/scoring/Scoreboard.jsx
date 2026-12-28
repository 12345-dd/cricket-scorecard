import { ArrowLeftRight } from 'lucide-react';
import { formatOvers } from '@cricket/shared';
import { PlateText } from '../../components/PlateText.jsx';
import { plural } from '../../lib/format.js';
import { ballLabel } from './ball.js';

const TONES = { W: 'bg-red-600 text-white', 4: 'bg-highlight-400 text-ink-950', 6: 'bg-highlight-400 text-ink-950' };

function Batter({ batter, name, onStrike }) {
  return (
    <div className={`min-w-0 flex-1 rounded-lg px-2.5 py-1 leading-tight lg:px-4 lg:py-3 ${onStrike ? 'bg-white text-ink-950' : 'bg-white/12'}`}>
      <p className="truncate text-sm font-semibold lg:text-base">
        {name ?? 'Next batter'}
        {onStrike && <span className="sr-only">, on strike</span>}
      </p>
      <p className="font-extrabold tabular-nums lg:text-2xl">
        {batter ? batter.runs : '–'}
        {batter && <span className={`ml-1.5 text-sm font-semibold ${onStrike ? 'text-zinc-600' : 'text-zinc-200'}`}>{plural(batter.balls, 'ball')}</span>}
      </p>
    </div>
  );
}

// innings: a snapshot. nameOf: player id to name.
export function Scoreboard({ innings, rules, teamName, nameOf, onSwap }) {
  const { runs, wickets, oversText, target, runsNeeded, ballsRemaining, runRate, strikerId, nonStrikerId, bowlerId } = innings;
  const batterOf = (id) => innings.batters.find(({ playerId }) => playerId === id);
  const over = innings.overs.at(-1);
  // Stays up after the last ball of an over, until the next over begins.
  const bowling = bowlerId ?? over?.bowlerIds.at(-1);
  const figures = innings.bowlers.find(({ playerId }) => playerId === bowling);
  const balls = bowlerId && over?.complete ? [] : (over?.balls ?? []);
  const chase = target !== null && !innings.endReason;

  return (
    <section aria-label="Score" className="on-primary flex shrink-0 flex-col gap-2.5 rounded-2xl bg-panel p-3 text-white shadow-lg shadow-ink-950/20 sm:p-4 lg:justify-between lg:gap-4 lg:p-6">
      <div className="lg:space-y-4">
        <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-start lg:gap-4">
          <div role="status" className="shrink-0 lg:order-last">
            <PlateText value={`${runs}/${wickets}`} size="md" />
          </div>
          <div className="min-w-0 text-right leading-tight lg:w-full lg:text-left">
            <p className="truncate font-bold lg:font-display lg:text-2xl lg:font-black">{teamName}</p>
            <p className="text-sm text-zinc-200 tabular-nums lg:text-base">
              {innings.superOver && <b className="text-highlight-400">Super over, </b>}
              {oversText} of {plural(rules.oversPerInnings, 'over')}
            </p>
          </div>
        </div>
        <p className="hidden text-lg font-bold text-highlight-400 tabular-nums lg:block">
          {chase ? `Needs ${plural(runsNeeded, 'run')} from ${plural(ballsRemaining, 'ball')}` : `Run rate ${runRate === null ? '–' : runRate.toFixed(2)}`}
        </p>
      </div>
      <div className="flex items-stretch gap-2">
        <Batter batter={batterOf(strikerId)} name={nameOf(strikerId)} onStrike={Boolean(strikerId)} />
        <button
          type="button"
          aria-label="Swap strike"
          title="Swap strike"
          disabled={!onSwap}
          onClick={onSwap}
          className="grid w-11 shrink-0 place-items-center rounded-lg text-highlight-400 ring-1 ring-white/30 ring-inset enabled:hover:bg-white/12 disabled:opacity-35"
        >
          <ArrowLeftRight size={20} aria-hidden="true" />
        </button>
        <Batter batter={batterOf(nonStrikerId)} name={innings.lastManStanding ? 'Last man batting' : nameOf(nonStrikerId)} onStrike={false} />
      </div>
      <div className="flex min-h-7 items-center justify-between gap-3 lg:flex-col lg:items-start">
        <p className="flex min-w-0 gap-1.5 text-sm lg:max-w-full lg:text-base">
          <span className="truncate font-semibold">{nameOf(bowling) ?? 'No bowler yet'}</span>
          {figures && (
            <span className="shrink-0 text-zinc-200 tabular-nums">
              {figures.wickets}-{figures.runs}
              <span className="max-sm:hidden"> ({formatOvers(figures.legalBalls, rules.ballsPerOver)})</span>
            </span>
          )}
        </p>
        {/* Phones have room for the newest five balls. */}
        <ol aria-label="This over" className="flex shrink-0 gap-1 lg:max-w-full lg:shrink lg:flex-wrap">
          {balls.map((ball, index) => {
            const label = ballLabel(ball);
            return (
              <li key={ball.id ?? index} className={`grid h-7 min-w-7 shrink-0 place-items-center rounded-sm px-1 text-sm font-extrabold tabular-nums lg:h-10 lg:min-w-10 lg:text-lg ${TONES[label] ?? 'bg-white text-ink-950'} ${index < balls.length - 5 ? 'max-sm:hidden' : ''}`}>
                {label}
              </li>
            );
          })}
        </ol>
      </div>
      {chase && (
        <p className="-mt-1 text-sm font-bold text-highlight-400 tabular-nums lg:hidden">
          Needs {plural(runsNeeded, 'run')} from {plural(ballsRemaining, 'ball')}
        </p>
      )}
    </section>
  );
}
