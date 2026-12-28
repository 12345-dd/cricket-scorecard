import { REVISED, TOSS_DECISION } from '@cricket/shared';
import { plural } from '../../lib/format.js';

export const scoreText = ({ runs, wickets }) => `${runs}/${wickets}`;
export const inningsOf = (match, side) => match.score.find((innings) => innings.side === side && !innings.superOver);
export const otherSide = (side) => (side === 'home' ? 'away' : 'home');

// The side's latest super over, or undefined.
export const superOverOf = (match, side) => match.score.findLast((innings) => innings.side === side && innings.superOver);

export function tossSummary({ toss, home, away }) {
  if (!toss) return 'Toss not done yet';
  const winner = toss.winner === 'home' ? home : away;
  return `${winner.shortName} won the toss and chose to ${toss.decision === TOSS_DECISION.BAT ? 'bat' : 'bowl'}`;
}

// Every innings on one line, such as "PP 45/2 (3.2), DD 45/0 (6.0), super over: DD 12/0 (1.0), PP 9/1 (1.0)".
export const scoreLine = (match) =>
  match.score
    .map((innings, index) => {
      const startsSuperOver = innings.superOver && match.score[index - 1]?.superOver !== innings.superOver;
      return `${startsSuperOver ? 'super over: ' : ''}${match[innings.side].shortName} ${scoreText(innings)} (${innings.oversText})`;
    })
    .join(', ');

// How a target was changed after rain.
export const TARGET_NAMES = { [REVISED.DLS]: 'DLS target', [REVISED.AGREED]: 'Agreed target' };
export const methodText = (revised) => (revised ? { [REVISED.DLS]: ' (DLS)', [REVISED.AGREED]: ' (revised)' }[revised] : '');

// result: { type, winner: 'home' | 'away' | null, margin, superOver, method }
// short: uses the team's short name, for small spaces.
export function resultText({ type, winner, margin, superOver, method }, teams, { short = false } = {}) {
  if (type === 'NO_RESULT') return short ? 'Abandoned' : 'Match abandoned, no result';
  if (type === 'TIE') return superOver ? 'Match tied after the super over' : `Match tied${methodText(method)}`;
  const name = short ? teams[winner].shortName : teams[winner].name;
  if (superOver) return `${name} won the super over`;
  return `${name} won by ${margin.runs ? plural(margin.runs, 'run') : plural(margin.wickets, 'wicket')}${methodText(method)}`;
}
