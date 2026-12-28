import { plural } from '../../lib/format.js';
import { resultText } from '../matches/score.js';

const CATCHING_UP = 3;
const MILESTONE = 50;
const WORDS = { 50: 'Fifty', 100: 'Hundred' };

const playedOf = (parts) => (parts ?? []).flat().filter(({ started }) => started);
const ballsOf = (innings) => innings.overs.flatMap(({ balls }) => balls);
const startsWith = (list, start) => start.length <= list.length && start.every((id, index) => list[index] === id);

// Runs that count as a four or six: over the rope, or off a wall worth that many.
const hitOf = ({ boundary, runs, wallZoneId }, rules) => (boundary ? runs : (rules.wallZones.find(({ id }) => id === wallZoneId)?.runs ?? 0));

function newIn(innings, before, rules) {
  const rowOf = (id) => innings.batting.find(({ playerId }) => playerId === id);
  const about = (id) => ({ side: innings.side, name: rowOf(id).player.name });
  const tally = ({ runs, balls }) => `${runs} off ${plural(balls, 'ball')}`;

  const hits = ballsOf(innings).slice(before ? ballsOf(before).length : 0).flatMap((ball) => {
    const hit = ball.wicket ? 0 : hitOf(ball, rules);
    if (hit !== 4 && hit !== 6) return [];
    return [{ key: `hit-${ball.id}`, type: hit === 4 ? 'four' : 'six', title: hit === 4 ? 'Four' : 'Six', ...about(ball.strikerId), detail: tally(rowOf(ball.strikerId)) }];
  });
  const milestones = innings.batting.filter(({ waiting }) => !waiting).flatMap((row) => {
    const runs = before?.batting.find(({ playerId }) => playerId === row.playerId)?.runs ?? 0;
    const reached = Math.floor(row.runs / MILESTONE) * MILESTONE;
    if (reached === 0 || runs >= reached) return [];
    return [{ key: `mark-${row.playerId}-${reached}`, type: 'milestone', title: WORDS[reached] ?? String(reached), ...about(row.playerId), countTo: row.runs, detail: `off ${plural(row.balls, 'ball')}` }];
  });
  const wickets = innings.fallOfWickets.slice(before?.fallOfWickets.length ?? 0).map(({ playerId, wicket }) => {
    const row = rowOf(playerId);
    return { key: `out-${playerId}-${wicket}`, type: 'wicket', title: 'Out', how: row.dismissal.kind, ...about(playerId), detail: `${row.runs} (${row.balls}), ${row.howOut}` };
  });
  return [...hits, ...milestones, ...wickets];
}

// What to celebrate now that the match has moved on. before, after: parts from buildScorecard, or null.
// Returns null when something was undone or corrected, so whatever is showing should stop.
export function momentsBetween(before, after, rules) {
  const [old, now] = [playedOf(before), playedOf(after)];
  const idsOf = (list) => list.flatMap(ballsOf).map(({ id }) => id);
  const [oldBalls, balls] = [idsOf(old), idsOf(now)];
  const lostWicket = old.some((innings, index) => innings.fallOfWickets.length > (now[index]?.fallOfWickets.length ?? 0));
  if (!startsWith(balls, oldBalls) || lostWicket) return null;
  // After a lost connection, old news is not celebrated.
  if (balls.length - oldBalls.length > CATCHING_UP) return [];
  return now.flatMap((innings, index) => newIn(innings, old[index], rules));
}

// The celebration when a match has just been won, or an empty list. before: its result until now.
export function winBetween(before, match) {
  const winner = match.result?.winner;
  if (before || !winner) return [];
  const { name } = match[winner];
  return [{ key: 'win', type: 'win', title: 'Winners', side: winner, name, detail: resultText(match.result, match).replace(`${name} `, '') }];
}
