import { plural } from '../../lib/format.js';

export const scoreText = ({ runs, wickets }) => `${runs}/${wickets}`;
export const inningsOf = (match, side) => match.score.find((innings) => innings.side === side);
export const otherSide = (side) => (side === 'home' ? 'away' : 'home');

// Both innings on one line, such as "PP 45/2 (3.2), DD 12/0 (1.0)".
export const scoreLine = (match) =>
  match.score.map((innings) => `${match[innings.side].shortName} ${scoreText(innings)} (${innings.oversText})`).join(', ');

// result: { type, winner: 'home' | 'away' | null, margin }
// short: uses the team's short name, for small spaces.
export function resultText({ type, winner, margin }, teams, { short = false } = {}) {
  if (type === 'NO_RESULT') return 'No result';
  if (type === 'TIE') return 'Match tied';
  const by = margin.runs ? plural(margin.runs, 'run') : plural(margin.wickets, 'wicket');
  return `${short ? teams[winner].shortName : teams[winner].name} won by ${by}`;
}
