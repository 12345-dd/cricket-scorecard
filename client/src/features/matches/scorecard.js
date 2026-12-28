import { computeMatch, DISMISSAL } from '@cricket/shared';
import { otherSide } from './score.js';

const nameIn = (names, id) => names.get(id) ?? 'Unknown player';

// How a batter's innings stands, such as "c Dev b Asha". isOver: the team's innings is over.
export function howOut({ status, dismissal }, names, isOver) {
  if (status === 'RETIRED_HURT') return 'retired hurt';
  if (status !== 'OUT') return isOver ? 'not out' : 'batting';

  const { kind, bowlerId, fielderId } = dismissal;
  const bowled = bowlerId ? `b ${nameIn(names, bowlerId)}` : '';
  const fielder = fielderId ? nameIn(names, fielderId) : null;
  switch (kind) {
    case DISMISSAL.BOWLED:
      return bowled;
    case DISMISSAL.CAUGHT:
      if (fielderId && fielderId === bowlerId) return `c & ${bowled}`;
      return fielder ? `c ${fielder} ${bowled}` : `caught, ${bowled}`;
    case DISMISSAL.STUMPED:
      return fielder ? `st ${fielder} ${bowled}` : `stumped, ${bowled}`;
    case DISMISSAL.LBW:
      return `lbw ${bowled}`;
    case DISMISSAL.HIT_WICKET:
      return `hit wicket ${bowled}`;
    case DISMISSAL.RUN_OUT:
      return fielder ? `run out (${fielder})` : 'run out';
    case DISMISSAL.OBSTRUCTING_FIELD:
      return 'obstructing the field';
    case DISMISSAL.HIT_BALL_TWICE:
      return 'hit the ball twice';
    case DISMISSAL.RETIRED_OUT:
      return 'retired out';
    default:
      return 'timed out';
  }
}

// Such as "wides 3, leg byes 1". Runs taken off for wickets are listed too, so the total adds up.
export function extrasText({ extras, wicketDeductions }) {
  const parts = [
    ['wides', extras.wides],
    ['no-balls', extras.noBalls],
    ['byes', extras.byes],
    ['leg byes', extras.legByes],
    ['penalties', extras.penalties],
    ['wickets', -wicketDeductions],
  ];
  return parts
    .filter(([, runs]) => runs !== 0)
    .map(([label, runs]) => `${label} ${runs < 0 ? `−${-runs}` : runs}`)
    .join(', ');
}

// Most runs, then fewest balls. Null until someone scores.
export const topBatter = (batters) =>
  batters.filter(({ runs }) => runs > 0).toSorted((a, b) => b.runs - a.runs || a.balls - b.balls)[0] ?? null;

// Most wickets, then fewest runs. Null until a bowler takes one.
export const topBowler = (bowlers) =>
  bowlers.filter(({ wickets }) => wickets > 0).toSorted((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0] ?? null;

function batterRow(batter, player, innings, names, best) {
  return {
    ...batter,
    player,
    isTop: batter === best,
    atCrease: batter.status === 'BATTING' && !innings.endReason,
    onStrike: batter.playerId === innings.strikerId && !innings.endReason,
    howOut: howOut(batter, names, Boolean(innings.endReason)),
    fall: innings.fallOfWickets.find(({ playerId }) => playerId === batter.playerId) ?? null,
    boundaryRuns: batter.fours * 4 + batter.sixes * 6,
  };
}

// One innings, ready to show. snapshot: from the engine, or null if it has not started.
function inningsCard(match, names, { side, superOver = 0, ...snapshot }) {
  const lineup = match.sides[side];
  const started = Boolean(snapshot.batters);
  const batters = snapshot.batters ?? [];
  const bowlers = snapshot.bowlers ?? [];
  const best = topBatter(batters);
  const bestBowler = topBowler(bowlers);
  const playerOf = (id) => match.sides.home.concat(match.sides.away).find((player) => player.id === id) ?? { id, name: nameIn(names, id) };
  const waiting = lineup.filter(({ id }) => !batters.some(({ playerId }) => playerId === id));

  return {
    ...snapshot,
    side,
    superOver,
    started,
    // Only a few bat in a super over, so the rest are left out.
    batting: [
      ...batters.map((batter) => batterRow(batter, playerOf(batter.playerId), snapshot, names, best)),
      ...(superOver && started ? [] : waiting).map((player) => ({ playerId: player.id, player, waiting: true, howOut: snapshot.endReason ? 'did not bat' : 'yet to bat' })),
    ],
    bowling: bowlers.map((bowler) => ({ ...bowler, player: playerOf(bowler.playerId), isTop: bowler === bestBowler, isBowling: bowler.playerId === snapshot.bowlerId && !snapshot.endReason })),
    overs: (snapshot.overs ?? []).map((over) => ({ ...over, bowlers: over.bowlerIds.map((id) => nameIn(names, id)).join(', ') })),
  };
}

// The match's scorecard: a list of parts, the match itself and then each super over. Each part has two innings.
export function buildScorecard(match, log) {
  const names = new Map(match.sides.home.concat(match.sides.away).map(({ id, name }) => [id, name]));
  const ids = (side) => match.sides[side].map(({ id }) => id);
  const { innings } = computeMatch({ rules: match.rules, toss: match.toss, sides: { home: ids('home'), away: ids('away') } }, log);

  const parts = [];
  for (let index = 0; index < innings.length; index += 2) {
    const first = innings[index];
    const second = innings[index + 1] ?? { side: otherSide(first.side), superOver: first.superOver };
    parts.push([first, second].map((one) => inningsCard(match, names, one)));
  }
  return parts;
}

// The best batter and bowler of each innings: [{ innings, batter, bowler }].
export const standouts = (parts) =>
  parts[0].filter(({ started }) => started).map((innings) => ({
    innings,
    batter: innings.batting.find(({ isTop }) => isTop) ?? null,
    bowler: innings.bowling.find(({ isTop }) => isTop) ?? null,
  }));
