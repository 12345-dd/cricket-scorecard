import { Card } from '../../components/Card.jsx';
import { PlayerBadge } from '../../components/PlayerBadge.jsx';
import { plural } from '../../lib/format.js';
import { teamLook } from '../../lib/teamLook.js';
import { otherSide, scoreText } from '../matches/score.js';
import { ballLabel, describeBall } from '../scoring/ball.js';
import { BallDot } from './BallDot.jsx';

const ROW = 'flex min-h-10 min-w-0 flex-1 items-center gap-2.5 short:min-h-8.5';
const BADGE = 'size-9 text-sm short:size-8';

function BatterLine({ row, look }) {
  if (!row) return <p className={`${ROW} font-semibold text-zinc-600`}>Next batter on the way</p>;
  const { player, runs, balls, fours, sixes, onStrike } = row;
  return (
    <p className={ROW}>
      <PlayerBadge name={player.name} look={look} className={`${BADGE} ${onStrike ? 'ring-3 ring-highlight-400' : ''}`} />
      <span className="min-w-0 flex-1 leading-tight">
        <b className="block truncate text-ink-950">{player.name}</b>
        <span className="block truncate text-sm text-zinc-600">
          {onStrike ? 'On strike' : 'Other end'}
          {fours + sixes > 0 && <span className="tabular-nums">, {[fours > 0 && `${fours} × 4`, sixes > 0 && `${sixes} × 6`].filter(Boolean).join(', ')}</span>}
        </span>
      </span>
      <span className="shrink-0 tabular-nums">
        <b className="text-2xl font-extrabold text-ink-950">{runs}</b>
        <span className="ml-1 text-sm text-zinc-600">({balls})</span>
      </span>
    </p>
  );
}

function BowlerLine({ innings, players, look }) {
  // Until the first ball, a bowler has no figures yet.
  const row = innings.bowling.find(({ isBowling }) => isBowling) ?? { player: players.find(({ id }) => id === innings.bowlerId), wickets: 0, runs: 0, oversText: '0.0' };
  if (!row.player) return <p className={`${ROW} font-semibold text-zinc-600`}>Next bowler to be chosen</p>;
  return (
    <p className={ROW}>
      <PlayerBadge name={row.player.name} look={look} className={BADGE} />
      <span className="min-w-0 flex-1 leading-tight">
        <b className="block truncate text-ink-950">{row.player.name}</b>
        <span className="block text-sm text-zinc-600">Bowling</span>
      </span>
      <span className="shrink-0 tabular-nums">
        <b className="text-2xl font-extrabold text-ink-950">
          {row.wickets}-{row.runs}
        </b>
        <span className="ml-1 text-sm text-zinc-600">({row.oversText})</span>
      </span>
    </p>
  );
}

function OverLine({ over }) {
  return (
    <div className={ROW}>
      <p className="w-18 shrink-0 text-sm leading-tight font-semibold text-zinc-600">{over?.complete ? 'Last over' : 'This over'}</p>
      {/* Long overs show their newest balls. */}
      <ol className="flex h-8 min-w-0 flex-1 flex-row-reverse flex-wrap justify-end gap-1.5 overflow-hidden">
        {(over?.balls ?? []).toReversed().map((ball, index, { length }) => (
          <li key={length - index} title={describeBall(ball)}>
            <BallDot label={ballLabel(ball)} className="motion-safe:animate-pop" />
            <span className="sr-only">{describeBall(ball)}</span>
          </li>
        ))}
      </ol>
      {over && <b className="shrink-0 text-ink-950 tabular-nums">{plural(over.runs, 'run')}</b>}
    </div>
  );
}

const rate = (value) => (value === null ? '–' : value.toFixed(2));

function Stats({ innings }) {
  const last = innings.fallOfWickets.at(-1);
  const together = { runs: innings.runs - (last?.runs ?? 0), balls: innings.legalBalls - (last?.legalBalls ?? 0) };
  const stats = [
    ['Together', `${together.runs} (${together.balls})`],
    ['Run rate', rate(innings.runRate)],
    innings.requiredRunRate !== null ? ['Needed', rate(innings.requiredRunRate)] : ['Last out', last ? scoreText({ runs: last.runs, wickets: last.wicket }) : '–'],
  ];
  return (
    <dl className="flex shrink-0 gap-2">
      {stats.map(([label, value]) => (
        <div key={label} className="min-w-0 flex-1 rounded-lg bg-primary-50 px-2.5 py-1.5 leading-tight short:py-1">
          <dt className="truncate text-sm text-zinc-600">{label}</dt>
          <dd className="font-extrabold text-ink-950 tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// What is happening in the middle: who is batting and bowling, and this over.
export function NowCard({ match, innings, className = '' }) {
  const batters = innings.batting.filter(({ atCrease }) => atCrease);
  const lookOf = (side) => teamLook(match[side], side === 'away' ? match.home : undefined);
  const bowlingSide = otherSide(innings.side);
  return (
    <Card aria-label="In the middle" className={`flex min-h-0 min-w-0 flex-col justify-between gap-1.5 px-3! py-2.5! sm:px-4! ${className}`}>
      <div className="flex min-h-0 flex-1 flex-col justify-evenly gap-1.5 sm:flex-row sm:gap-6">
        <div className="flex min-w-0 flex-col justify-evenly gap-1.5 sm:flex-1">
          <BatterLine row={batters[0]} look={lookOf(innings.side)} />
          {!innings.lastManStanding && <BatterLine row={batters[1]} look={lookOf(innings.side)} />}
        </div>
        <div className="flex min-w-0 flex-col justify-evenly gap-1.5 max-sm:border-t max-sm:border-zinc-200 max-sm:pt-1.5 sm:flex-1 sm:border-l sm:border-zinc-200 sm:pl-6">
          <BowlerLine innings={innings} players={match.sides[bowlingSide]} look={lookOf(bowlingSide)} />
          <OverLine over={innings.overs.at(-1)} />
        </div>
      </div>
      <Stats innings={innings} />
    </Card>
  );
}
