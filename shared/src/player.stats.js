// What each player did, from the innings of finished matches. Super overs do not count, as in official records.
import { DISMISSAL } from './events.js';
import { formatOvers } from './scoring.engine.js';

// Impact points, to compare batters, bowlers and fielders.
export const IMPACT = Object.freeze({ RUN: 1, WICKET: 20, FIELDING: 10 });

const FIELDING = { [DISMISSAL.CAUGHT]: 'catches', [DISMISSAL.STUMPED]: 'stumpings', [DISMISSAL.RUN_OUT]: 'runOuts' };
const dismissalsBy = ({ catches, stumpings, runOuts }) => catches + stumpings + runOuts;

const impactOf = (line) =>
  (line.batting?.runs ?? 0) * IMPACT.RUN + (line.bowling?.wickets ?? 0) * IMPACT.WICKET + dismissalsBy(line) * IMPACT.FIELDING;

// One match: a Map from each player's id to their line. sides: { home: [playerId], away: [playerId] }.
// batting and bowling are null for someone who did not.
export function matchLines(sides, innings) {
  const lines = new Map([...sides.home, ...sides.away].map((id) => [id, { batting: null, bowling: null, catches: 0, stumpings: 0, runOuts: 0 }]));
  for (const { superOver, batters, bowlers, ballsPerOver } of innings) {
    if (superOver) continue;
    for (const { playerId, status, runs, balls, fours, sixes, dismissal } of batters) {
      lines.get(playerId).batting = { runs, balls, fours, sixes, isOut: status === 'OUT' };
      const fielder = lines.get(dismissal?.fielderId);
      const job = FIELDING[dismissal?.kind];
      if (fielder && job) fielder[job] += 1;
    }
    for (const { playerId, legalBalls, maidens, runs, wickets } of bowlers) {
      lines.get(playerId).bowling = { balls: legalBalls, ballsPerOver, maidens, runs, wickets };
    }
  }
  for (const line of lines.values()) line.impact = impactOf(line);
  return lines;
}

const sum = (list, valueOf) => list.reduce((total, item) => total + valueOf(item), 0);
const divide = (value, by) => (by > 0 ? value / by : null);

// The better of two scores: more runs, then not out.
const byScore = (a, b) => b.runs - a.runs || Number(a.isOut) - Number(b.isOut) || a.balls - b.balls;
// The better of two bowling figures: more wickets, then fewer runs.
const byFigures = (a, b) => b.wickets - a.wickets || a.runs - b.runs || b.balls - a.balls;

function addBatting(all) {
  const runs = sum(all, (one) => one.runs);
  const balls = sum(all, (one) => one.balls);
  const outs = all.filter(({ isOut }) => isOut).length;
  return {
    innings: all.length,
    notOuts: all.length - outs,
    runs,
    balls,
    fours: sum(all, (one) => one.fours),
    sixes: sum(all, (one) => one.sixes),
    highest: all.toSorted(byScore)[0] ?? null,
    average: divide(runs, outs),
    strikeRate: divide(runs * 100, balls),
    fifties: all.filter((one) => one.runs >= 50 && one.runs < 100).length,
    hundreds: all.filter((one) => one.runs >= 100).length,
  };
}

function addBowling(all) {
  const runs = sum(all, (one) => one.runs);
  const balls = sum(all, (one) => one.balls);
  const wickets = sum(all, (one) => one.wickets);
  const lengths = new Set(all.map(({ ballsPerOver }) => ballsPerOver));
  return {
    innings: all.length,
    balls,
    // Overs of different lengths cannot be added up.
    oversText: lengths.size === 1 ? formatOvers(balls, [...lengths][0]) : lengths.size === 0 ? '0.0' : null,
    maidens: sum(all, (one) => one.maidens),
    runs,
    wickets,
    best: all.toSorted(byFigures)[0] ?? null,
    average: divide(runs, wickets),
    economy: divide(runs, sum(all, (one) => one.balls / one.ballsPerOver)),
    strikeRate: divide(balls, wickets),
  };
}

// Adds up a player's lines, for a tournament or a whole career.
export function addLines(lines) {
  const fielding = {
    catches: sum(lines, (line) => line.catches),
    stumpings: sum(lines, (line) => line.stumpings),
    runOuts: sum(lines, (line) => line.runOuts),
  };
  return {
    matches: lines.length,
    batting: addBatting(lines.flatMap(({ batting }) => batting ?? [])),
    bowling: addBowling(lines.flatMap(({ bowling }) => bowling ?? [])),
    fielding: { ...fielding, dismissals: dismissalsBy(fielding) },
    impact: sum(lines, (line) => line.impact),
  };
}

// The records of a tournament, in the order they are shown.
// valueOf: null for a player with nothing to show. lowest: a smaller value is better. then: settles equal values.
// share: counted over the balls of this part of the game, so a few lucky balls do not lead.
export const BOARDS = Object.freeze([
  { key: 'impact', valueOf: ({ impact }) => impact || null, then: (a, b) => a.matches - b.matches },
  { key: 'runs', valueOf: ({ batting }) => batting.runs || null, then: (a, b) => a.batting.balls - b.batting.balls },
  { key: 'highest', valueOf: ({ batting }) => batting.highest?.runs || null, then: (a, b) => byScore(a.batting.highest, b.batting.highest) },
  { key: 'sixes', valueOf: ({ batting }) => batting.sixes || null, then: (a, b) => b.batting.fours - a.batting.fours },
  { key: 'strikeRate', share: 'batting', valueOf: ({ batting }) => batting.strikeRate || null, then: (a, b) => b.batting.balls - a.batting.balls },
  { key: 'wickets', valueOf: ({ bowling }) => bowling.wickets || null, then: (a, b) => a.bowling.runs - b.bowling.runs },
  { key: 'bestBowling', valueOf: ({ bowling }) => bowling.best?.wickets || null, then: (a, b) => byFigures(a.bowling.best, b.bowling.best) },
  { key: 'economy', share: 'bowling', lowest: true, valueOf: ({ bowling }) => bowling.economy, then: (a, b) => b.bowling.balls - a.bowling.balls },
  { key: 'fielding', valueOf: ({ fielding }) => fielding.dismissals || null, then: (a, b) => b.fielding.catches - a.fielding.catches },
]);

const FEWEST_BALLS = 6;

// players: [{ stats, … }], with stats from addLines. Returns { rows: [{ …player, value, share }], fewestBalls }, best first.
// share: from 0 to 1, how the value compares with the best. fewestBalls: needed to be on this board, or null.
export function rankPlayers(players, key) {
  const board = BOARDS.find((one) => one.key === key);
  const { share, lowest = false, valueOf, then } = board;
  const fewestBalls = share ? Math.max(FEWEST_BALLS, Math.ceil(Math.max(0, ...players.map(({ stats }) => stats[share].balls)) / 4)) : null;
  const rows = players
    .filter(({ stats }) => valueOf(stats) !== null && (!share || stats[share].balls >= fewestBalls))
    .map((player) => ({ ...player, value: valueOf(player.stats) }))
    .sort((a, b) => (lowest ? a.value - b.value : b.value - a.value) || then(a.stats, b.stats));
  const best = rows[0]?.value;
  const compare = (value) => (value === best ? 1 : lowest ? best / value : value / best);
  return { rows: rows.map((row) => ({ ...row, share: compare(row.value) })), fewestBalls };
}
