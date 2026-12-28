import { plural } from '../../lib/format.js';

export const scoreText = ({ runs, wickets }) => `${runs}/${wickets}`;

// Both innings on one line, such as "PP 45/2 (3.2), DD 12/0 (1.0)".
export const scoreLine = (match) =>
  match.score.map((innings) => `${match[innings.side].shortName} ${scoreText(innings)} (${innings.oversText})`).join(', ');

// result: { type, winner: 'home' | 'away' | null, margin }
export function resultText({ type, winner, margin }, teams) {
  if (type === 'NO_RESULT') return 'No result';
  if (type === 'TIE') return 'Match tied';
  const by = margin.runs ? plural(margin.runs, 'run') : plural(margin.wickets, 'wicket');
  return `${teams[winner].name} won by ${by}`;
}
