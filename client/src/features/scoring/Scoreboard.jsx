import { ArrowLeftRight } from 'lucide-react';
import { formatOvers } from '@cricket/shared';
import { Crest } from '../../components/Crest.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Stadium } from '../../components/Stadium.jsx';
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

function Stat({ label, children }) {
  return (
    <div className="min-w-0 flex-1 rounded-lg bg-ink-950/45 px-3 py-2 leading-tight">
      <dt className="truncate text-sm text-zinc-200">{label}</dt>
      <dd className="text-xl font-extrabold tabular-nums">{children}</dd>
    </div>
  );
}

function Progress({ label, value, total, tone }) {
  return (
    <div>
      <p className="mb-1 flex justify-between text-sm font-semibold tabular-nums">
        <span>{label}</span>
        <span className="text-zinc-200">
          {value} of {total}
        </span>
      </p>
      <div className="h-2.5 overflow-hidden rounded-full bg-white/20">
        <div className={`h-full rounded-full transition-[width] duration-500 ${tone}`} style={{ width: `${Math.min(100, Math.max(0, (100 * value) / total))}%` }} />
      </div>
    </div>
  );
}

const SHOWN_OVERS = 12;

// One column for each over, as tall as its runs. The newest is gold. Red marks are wickets.
function OverColumns({ overs }) {
  const shown = overs.slice(-SHOWN_OVERS);
  const most = Math.max(1, ...shown.map(({ runs }) => runs));
  return (
    <figure className="flex min-h-0 flex-1 flex-col">
      <figcaption className="text-sm font-semibold">Runs each over</figcaption>
      <ol className="flex min-h-0 flex-1 items-stretch gap-1.5">
        {shown.map(({ number, runs, wickets }, index) => (
          <li key={number} className="flex min-w-0 max-w-14 flex-1 flex-col items-center justify-end text-sm leading-tight tabular-nums">
            <span className="sr-only">
              Over {number}: {plural(runs, 'run')}, {plural(wickets, 'wicket')}
            </span>
            <span aria-hidden="true" className="flex gap-0.5 pb-0.5">
              {Array.from({ length: Math.min(3, wickets) }, (_, mark) => (
                <span key={mark} className="size-1.5 rounded-full bg-red-500" />
              ))}
            </span>
            <b aria-hidden="true">{runs}</b>
            <span aria-hidden="true" className="flex min-h-0 w-full flex-1 items-end">
              <span className={`w-full rounded-t-sm ${index === shown.length - 1 ? 'bg-highlight-400' : 'bg-white/45'}`} style={{ height: `max(3px, ${(100 * runs) / most}%)` }} />
            </span>
            <span aria-hidden="true" className="text-zinc-200">{number}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

const rateText = (rate) => (rate === null ? '–' : rate.toFixed(2));

// innings: a snapshot. nameOf: player id to name. opponent: see teamLook.
export function Scoreboard({ innings, rules, team, opponent, nameOf, onSwap }) {
  const { runs, wickets, oversText, target, runsNeeded, ballsRemaining, runRate, strikerId, nonStrikerId, bowlerId } = innings;
  const batterOf = (id) => innings.batters.find(({ playerId }) => playerId === id);
  const over = innings.overs.at(-1);
  // Stays up after the last ball of an over, until the next over begins.
  const bowling = bowlerId ?? over?.bowlerIds.at(-1);
  const figures = innings.bowlers.find(({ playerId }) => playerId === bowling);
  const balls = bowlerId && over?.complete ? [] : (over?.balls ?? []);
  const chase = target !== null && !innings.endReason;
  const lastWicket = innings.fallOfWickets.at(-1) ?? { runs: 0, legalBalls: 0 };
  const allBalls = rules.oversPerInnings * rules.ballsPerOver;

  return (
    <section aria-label="Score" className="on-primary relative isolate flex shrink-0 flex-col gap-2.5 overflow-hidden rounded-2xl bg-panel p-3 text-white shadow-lg shadow-ink-950/20 sm:p-4 lg:justify-between lg:gap-4 lg:p-6 lg:short:p-4">
      <Stadium className="w-full opacity-45 [mask-image:linear-gradient(to_top,black_30%,transparent)]" />
      <div className="lg:space-y-4 lg:short:space-y-2">
        <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-start lg:gap-4">
          <div role="status" className="shrink-0 lg:order-last">
            <PlateText value={`${runs}/${wickets}`} size="md" />
          </div>
          <div className="min-w-0 text-right leading-tight lg:grid lg:w-full lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-x-4 lg:text-left">
            <Crest team={team} opponent={opponent} className="row-span-2 h-16 max-lg:hidden short:h-12" />
            <p title={team.name} className="line-clamp-1 font-bold lg:line-clamp-2 lg:short:line-clamp-1 lg:self-end lg:font-display lg:text-2xl lg:font-black">{team.name}</p>
            <p className="text-sm text-zinc-200 tabular-nums lg:self-start lg:text-base">
              {innings.superOver && <b className="text-highlight-400">Super over, </b>}
              {oversText} of {plural(rules.oversPerInnings, 'over')}
            </p>
          </div>
        </div>
        <p className="hidden text-lg font-bold text-highlight-400 tabular-nums empty:hidden lg:block">
          {chase && `Needs ${plural(runsNeeded, 'run')} from ${plural(ballsRemaining, 'ball')}`}
        </p>
      </div>
      <dl className="hidden gap-2 lg:flex">
        <Stat label="Run rate">{rateText(runRate)}</Stat>
        {chase ? <Stat label="Rate needed">{rateText(innings.requiredRunRate)}</Stat> : <Stat label="Extras">{innings.extras.total}</Stat>}
        <Stat label={innings.fallOfWickets.length > 0 ? 'Since last wicket' : 'Opening stand'}>
          {runs - lastWicket.runs} <span className="text-sm font-semibold text-zinc-200">({innings.legalBalls - lastWicket.legalBalls})</span>
        </Stat>
      </dl>
      {chase && (
        <div className="hidden space-y-2.5 lg:block short:hidden">
          <Progress label="Runs" value={runs} total={target} tone="bg-highlight-400" />
          <Progress label="Balls" value={innings.legalBalls} total={allBalls} tone="bg-white/70" />
        </div>
      )}
      {!chase && innings.overs.length > 0 && (
        <div className="hidden min-h-0 flex-1 flex-col lg:[@media(min-height:46rem)]:flex">
          <OverColumns overs={innings.overs} />
        </div>
      )}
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
