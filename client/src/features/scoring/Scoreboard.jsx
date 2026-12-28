import { ArrowLeftRight } from 'lucide-react';
import { Crest } from '../../components/Crest.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { PlayerBadge } from '../../components/PlayerBadge.jsx';
import { plural } from '../../lib/format.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { ballLabel, describeBall } from './ball.js';
import { Ground } from './Ground.jsx';

const BOARD = 'on-primary relative isolate flex shrink-0 flex-col overflow-hidden rounded-2xl bg-panel text-white shadow-lg shadow-ink-950/20';
const TONES = { W: 'bg-red-600 text-white', 4: 'bg-highlight-400 text-ink-950', 6: 'bg-highlight-400 text-ink-950' };
const rateText = (rate) => (rate === null ? '–' : rate.toFixed(2));

function SwapButton({ onSwap, className }) {
  return (
    <button type="button" aria-label="Swap strike" title="Swap strike" disabled={!onSwap} onClick={onSwap} className={`grid shrink-0 place-items-center transition ${className}`}>
      <ArrowLeftRight size={20} aria-hidden="true" />
    </button>
  );
}

const Chase = ({ runsNeeded, ballsRemaining }) => `Needs ${plural(runsNeeded, 'run')} from ${plural(ballsRemaining, 'ball')}`;

function Overs({ innings, rules }) {
  return (
    <>
      {innings.superOver && <b className="text-highlight-400">Super over, </b>}
      {innings.oversText} of {plural(rules.oversPerInnings, 'over')}
    </>
  );
}

function SmallBatter({ batter, name, onStrike }) {
  return (
    <div className={`min-w-0 flex-1 rounded-lg px-2.5 py-1 leading-tight ${onStrike ? 'bg-white text-ink-950' : 'bg-white/12'}`}>
      <p className="truncate text-sm font-semibold">
        {name ?? 'Next batter'}
        {onStrike && <span className="sr-only">, on strike</span>}
      </p>
      <p className="font-extrabold tabular-nums">
        {batter ? batter.runs : '–'}
        {batter && <span className={`ml-1.5 text-sm font-semibold ${onStrike ? 'text-zinc-600' : 'text-zinc-200'}`}>{plural(batter.balls, 'ball')}</span>}
      </p>
    </div>
  );
}

// Phones and tablets: as low as possible, to leave room for the buttons.
function SmallBoard({ innings, rules, team, striker, nonStriker, bowler, balls, isChase, onSwap }) {
  return (
    <section aria-label="Score" className={`${BOARD} gap-2.5 p-3 sm:p-4`}>
      <div className="flex items-center justify-between gap-3">
        <div role="status" className="shrink-0">
          <PlateText value={`${innings.runs}/${innings.wickets}`} size="md" />
        </div>
        <div className="min-w-0 text-right leading-tight">
          <p className="truncate font-bold">{team.name}</p>
          <p className="text-sm text-zinc-200 tabular-nums">
            <Overs innings={innings} rules={rules} />
          </p>
        </div>
      </div>
      <div className="flex items-stretch gap-2">
        <SmallBatter {...striker} onStrike={Boolean(striker.name)} />
        <SwapButton onSwap={onSwap} className="w-11 rounded-lg text-highlight-400 ring-1 ring-white/30 ring-inset disabled:opacity-35" />
        <SmallBatter {...nonStriker} />
      </div>
      <div className="flex min-h-7 items-center justify-between gap-3">
        <p className="flex min-w-0 gap-1.5 text-sm">
          <span className="truncate font-semibold">{bowler.name ?? 'No bowler yet'}</span>
          {bowler.figures && (
            <span className="shrink-0 text-zinc-200 tabular-nums">
              {bowler.figures.wickets}-{bowler.figures.runs}
              <span className="max-sm:hidden"> ({bowler.figures.oversText})</span>
            </span>
          )}
        </p>
        {/* Phones have room for the newest five balls. */}
        <ol aria-label="This over" className="flex shrink-0 gap-1">
          {balls.map((ball, index) => {
            const label = ballLabel(ball);
            return (
              <li key={ball.id ?? index} className={`grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1 text-sm font-extrabold tabular-nums ${TONES[label] ?? 'bg-white text-ink-950'} ${index < balls.length - 5 ? 'max-sm:hidden' : ''}`}>
                {label}
              </li>
            );
          })}
        </ol>
      </div>
      {isChase && (
        <p className="-mt-1 text-sm font-bold text-highlight-400 tabular-nums">
          <Chase {...innings} />
        </p>
      )}
    </section>
  );
}

// A batter at their end of the pitch. isWaiting: this is the place being filled now.
function BatterCard({ batter, name, end, look, onStrike = false, isWaiting = false }) {
  if (!name) {
    return (
      <div className={`flex min-w-0 flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-ink-950 px-2 py-3 text-center leading-tight ${isWaiting ? 'border-highlight-400' : 'border-white/35'}`}>
        <p className={`font-bold ${isWaiting ? 'text-highlight-400' : ''}`}>Next batter</p>
        <p className="mt-0.5 text-sm text-zinc-200">{end}</p>
      </div>
    );
  }
  return (
    <div className={`flex min-w-0 flex-1 flex-col items-center rounded-2xl px-2 py-3 text-center leading-tight shadow-lg short:py-2 ${onStrike ? 'bg-white text-ink-950 ring-4 ring-highlight-400' : 'bg-ink-950 ring-1 ring-white/30 ring-inset'}`}>
      <PlayerBadge name={name} look={look} className="mb-1.5 size-11 text-base ring-2 ring-white short:hidden" />
      <p title={name} className="line-clamp-1 w-full font-bold break-all">{name}</p>
      <p className="text-3xl font-extrabold tabular-nums short:text-2xl">
        {batter ? batter.runs : 0}
        <span className={`ml-1 text-sm font-semibold ${onStrike ? 'text-zinc-600' : 'text-zinc-200'}`}>({batter ? batter.balls : 0})</span>
      </p>
      <p className={`text-sm font-semibold ${onStrike ? 'text-primary-700' : 'text-zinc-200'}`}>{end}</p>
    </div>
  );
}

// A place for every ball of the over, filled as they are bowled. Wides and no-balls add places.
function OverBalls({ balls, legalBalls, ballsPerOver }) {
  const left = Math.max(0, ballsPerOver - legalBalls);
  return (
    <ol aria-label="This over" className="flex basis-full flex-wrap gap-1.5">
      {balls.map((ball, index) => {
        const label = ballLabel(ball);
        return (
          <li key={ball.id ?? index} title={describeBall(ball)} className={`grid h-9 min-w-9 place-items-center rounded-full px-1.5 text-sm font-extrabold tabular-nums motion-safe:animate-pop ${TONES[label] ?? 'bg-white text-ink-950'}`}>
            {label}
          </li>
        );
      })}
      {Array.from({ length: left }, (_, index) => (
        <li key={`left-${index}`} aria-hidden="true" className="size-9 rounded-full border-2 border-dashed border-white/35" />
      ))}
    </ol>
  );
}

function Stat({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="truncate text-zinc-200">{label}</dt>
      <dd className="shrink-0 text-base leading-tight font-extrabold tabular-nums">{children}</dd>
    </div>
  );
}

// The overs bowled, as a dial that fills up.
function OversDial({ innings: { legalBalls, oversText }, rules: { oversPerInnings, ballsPerOver } }) {
  const share = Math.min(1, legalBalls / (oversPerInnings * ballsPerOver));
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <p className="text-right text-sm leading-tight text-zinc-200">
        <span className="sr-only">{oversText} </span>of {plural(oversPerInnings, 'over')}
      </p>
      <div aria-hidden="true" className="relative grid size-15 place-items-center short:size-12">
        <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="4">
          <circle cx="20" cy="20" r="17.500" className="fill-ink-950/55 stroke-white/20" />
          <circle cx="20" cy="20" r="17.500" pathLength="100" strokeDasharray={`${share * 100} 100`} className="stroke-highlight-400 transition-[stroke-dasharray] duration-500" />
        </svg>
        <b className="relative font-extrabold tabular-nums short:text-sm">{oversText}</b>
      </div>
    </div>
  );
}

function Progress({ label, value, total, tone }) {
  return (
    <div className="flex items-center gap-3 text-sm font-semibold tabular-nums">
      <span className="w-10">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/20">
        <div className={`h-full rounded-full transition-[width] duration-500 ${tone}`} style={{ width: `${Math.min(100, Math.max(0, (100 * value) / total))}%` }} />
      </div>
      <span className="w-20 text-right text-zinc-200">
        {value} of {total}
      </span>
    </div>
  );
}

const SHOWN_OVERS = 12;

// One column for each over, as tall as its runs. The newest is gold. Red marks are wickets.
function OverColumns({ overs }) {
  const shown = overs.slice(-SHOWN_OVERS);
  const most = Math.max(1, ...shown.map(({ runs }) => runs));
  return (
    <ol aria-label="Runs each over" className="flex h-24 shrink-0 items-stretch gap-1.5">
      {shown.map(({ number, runs, wickets }, index) => (
        <li key={number} className="flex max-w-14 min-w-0 flex-1 flex-col items-center justify-end text-sm leading-tight tabular-nums">
          <span className="sr-only">
            Over {number}: {plural(runs, 'run')}, {plural(wickets, 'wicket')}
          </span>
          <span aria-hidden="true" className="flex items-center gap-1 font-bold">
            {runs}
            {Array.from({ length: Math.min(3, wickets) }, (_, mark) => (
              <span key={mark} className="size-1.5 rounded-full bg-red-500" />
            ))}
          </span>
          <span aria-hidden="true" className="flex min-h-0 w-full flex-1 items-end">
            <span className={`w-full rounded-t-md ${index === shown.length - 1 ? 'bg-highlight-400' : 'bg-white/45'}`} style={{ height: `max(3px, ${(100 * runs) / most}%)` }} />
          </span>
          <span aria-hidden="true" className="text-xs text-zinc-200">Over {number}</span>
        </li>
      ))}
    </ol>
  );
}

// Large screens: the ground from above, with the batters at their ends of the pitch.
function LargeBoard({ innings, rules, team, opponent, look, bowlingLook, striker, nonStriker, bowler, balls, legalBalls, isChase, onSwap }) {
  const { runs, wickets, target, runRate, needsBatter } = innings;
  const lastWicket = innings.fallOfWickets.at(-1) ?? { runs: 0, legalBalls: 0 };
  const started = innings.overs.length > 0;
  return (
    <section aria-label="Score" className={`${BOARD} min-h-0 gap-4 p-5 short:gap-3 short:p-4`}>
      <div className="flex shrink-0 items-center gap-4">
        <Crest team={team} opponent={opponent} className="h-14 short:h-11" />
        <div className="min-w-0 flex-1">
          <p title={team.name} className="line-clamp-2 font-display text-2xl leading-tight font-black short:line-clamp-1 short:text-xl max-xl:text-xl">{team.name}</p>
          <p className="text-sm text-zinc-200">{innings.superOver ? <b className="text-highlight-400">Super over</b> : target === null ? 'Batting first' : 'Batting second'}</p>
        </div>
        <OversDial innings={innings} rules={rules} />
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-2xl bg-ink-950/55 px-4 py-3 ring-1 ring-white/10 ring-inset short:py-2">
        <div role="status" className="shrink-0">
          <PlateText value={`${runs}/${wickets}`} size="board" />
        </div>
        <dl className="min-w-36 flex-1 space-y-0.5 text-sm leading-tight">
          <Stat label="Run rate">{rateText(runRate)}</Stat>
          {isChase ? <Stat label="Rate needed">{rateText(innings.requiredRunRate)}</Stat> : <Stat label="Extras">{innings.extras.total}</Stat>}
          <Stat label={innings.fallOfWickets.length > 0 ? 'Since wicket' : 'Opening stand'}>
            {runs - lastWicket.runs} <span className="font-semibold text-zinc-200">({innings.legalBalls - lastWicket.legalBalls})</span>
          </Stat>
        </dl>
      </div>
      {isChase && (
        <p className="-my-1 rounded-lg bg-highlight-400 px-3 py-1.5 text-center font-extrabold text-ink-950 tabular-nums">
          <Chase {...innings} />
        </p>
      )}

      <div className="relative isolate -mx-5 flex min-h-34 flex-1 items-center justify-between px-5 short:-mx-4 short:px-4">
        <Ground className="absolute inset-0 -z-10 size-full" />
        {/* The pitch, between the two batters. */}
        <div aria-hidden="true" className="absolute inset-x-10 top-1/2 -z-10 h-20 -translate-y-1/2 rounded-md bg-[color-mix(in_oklab,var(--highlight-400)_55%,var(--ink-950))]" />
        <div className="flex w-full items-stretch gap-3">
          <BatterCard {...striker} end="On strike" look={look} onStrike isWaiting={needsBatter && !striker.name} />
          <SwapButton onSwap={onSwap} className="size-12 self-center rounded-full bg-highlight-400 text-ink-950 shadow-lg enabled:hover:bg-highlight-300 disabled:bg-white/25 disabled:text-white/60 motion-safe:enabled:active:rotate-180" />
          <BatterCard {...nonStriker} end="Other end" look={look} isWaiting={needsBatter && Boolean(striker.name) && !nonStriker.name} />
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-ink-950/45 p-3 short:py-2">
        {bowler.name && <PlayerBadge name={bowler.name} look={bowlingLook} className="size-9 text-sm ring-2 ring-white" />}
        <p title={bowler.name} className="min-w-0 flex-1 truncate font-bold">{bowler.name ?? 'No bowler yet'}</p>
        {bowler.figures && (
          <p className="shrink-0 text-zinc-200 tabular-nums">
            <b className="text-lg font-extrabold text-white">
              {bowler.figures.wickets}-{bowler.figures.runs}
            </b>{' '}
            ({bowler.figures.oversText})
          </p>
        )}
        <OverBalls balls={balls} legalBalls={legalBalls} ballsPerOver={rules.ballsPerOver} />
      </div>

      <div className="hidden shrink-0 empty:hidden [@media(min-height:46rem)]:block">
        {isChase && (
          <div className="space-y-2">
            <Progress label="Runs" value={runs} total={target} tone="bg-highlight-400" />
            <Progress label="Balls" value={innings.legalBalls} total={rules.oversPerInnings * rules.ballsPerOver} tone="bg-white/70" />
          </div>
        )}
        {!isChase && started && <OverColumns overs={innings.overs} />}
      </div>
    </section>
  );
}

// innings: a snapshot. nameOf: player id to name. opponent: see teamLook. look, bowlingLook: from teamLook.
export function Scoreboard({ innings, nameOf, ...props }) {
  const isLarge = useMediaQuery('(min-width: 64rem)');
  const { strikerId, nonStrikerId, bowlerId } = innings;
  const batterOf = (id) => innings.batters.find(({ playerId }) => playerId === id);
  const over = innings.overs.at(-1);
  // Stays up after the last ball of an over, until the next over begins.
  const bowling = bowlerId ?? over?.bowlerIds.at(-1);
  const showsOver = over && !(bowlerId && over.complete);

  const Board = isLarge ? LargeBoard : SmallBoard;
  return (
    <Board
      {...props}
      innings={innings}
      striker={{ batter: batterOf(strikerId), name: nameOf(strikerId) }}
      nonStriker={{ batter: batterOf(nonStrikerId), name: innings.lastManStanding ? 'Last man batting' : nameOf(nonStrikerId) }}
      bowler={{ name: nameOf(bowling), figures: innings.bowlers.find(({ playerId }) => playerId === bowling) }}
      balls={showsOver ? over.balls : []}
      legalBalls={showsOver ? over.legalBalls : 0}
      isChase={innings.target !== null && !innings.endReason}
    />
  );
}
