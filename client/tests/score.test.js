import { expect, it } from 'vitest';
import { inningsOf, resultText, scoreLine, superOverOf } from '../src/features/matches/score.js';

const teams = { home: { name: 'Surat Lions', shortName: 'SL' }, away: { name: 'Rajkot Rhinos', shortName: 'RR' } };
const innings = (side, runs, superOver) => ({ side, runs, wickets: 0, oversText: '1.0', ...(superOver && { superOver }) });
const match = { ...teams, score: [innings('home', 40), innings('away', 40), innings('away', 9, 1), innings('home', 9, 1), innings('home', 12, 2)] };

it('keeps super overs apart from the match score', () => {
  expect(inningsOf(match, 'away').runs).toBe(40);
  expect([superOverOf(match, 'home').runs, superOverOf(match, 'away').runs]).toEqual([12, 9]);
  expect(scoreLine(match)).toBe('SL 40/0 (1.0), RR 40/0 (1.0), super over: RR 9/0 (1.0), SL 9/0 (1.0), super over: SL 12/0 (1.0)');
});

it('says how a match was settled', () => {
  expect(resultText({ type: 'WIN', winner: 'away', margin: { runs: 4 } }, teams)).toBe('Rajkot Rhinos won by 4 runs');
  expect(resultText({ type: 'WIN', winner: 'home', margin: { runs: 4 }, superOver: 1 }, teams, { short: true })).toBe('SL won the super over');
  expect(resultText({ type: 'TIE', winner: null, margin: null }, teams)).toBe('Match tied');
});
