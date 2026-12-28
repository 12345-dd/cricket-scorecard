import { expect, it } from 'vitest';
import { computeStandings } from '@cricket/shared';

const innings = (side, runs, extra = {}) => ({
  side, status: 'COMPLETED', endReason: 'OVERS_COMPLETE', runs, legalBalls: 60, ballsRemaining: 0, ballsPerOver: 6, wicketsInHand: 3, penaltyRunsConceded: 0, ...extra,
});
const win = (winner, extra = {}) => ({ type: 'WIN', winner, margin: {}, ...extra });
const points = { win: 3, shared: 1, loss: 0 };
const table = (matches, teamIds = ['A', 'B', 'C']) => computeStandings({ teamIds, points, matches });

it('adds up results, points and form', () => {
  const rows = table([
    { homeId: 'A', awayId: 'B', result: win('home'), innings: [innings('home', 100), innings('away', 80)] },
    { homeId: 'C', awayId: 'A', result: win('home'), innings: [innings('away', 50), innings('home', 51)] },
    { homeId: 'B', awayId: 'C', result: { type: 'NO_RESULT', winner: null }, innings: [innings('home', 9, { endReason: 'ABANDONED' })] },
  ]);
  expect(rows.map(({ teamId, played, won, lost, noResult, points: total, form }) => [teamId, played, won, lost, noResult, total, form.join('')])).toEqual([
    ['C', 2, 1, 0, 1, 4, 'WN'],
    ['A', 2, 1, 1, 0, 3, 'WL'],
    ['B', 2, 0, 1, 1, 1, 'LN'],
  ]);
  // Across both matches, A made 150 in 20 overs and gave away 131 in 20.
  expect(rows[1].netRunRate).toBeCloseTo(150 / 20 - 131 / 20, 10);
});

it('uses net run rate when teams are level on points', () => {
  const rows = table([
    { homeId: 'A', awayId: 'C', result: win('home'), innings: [innings('home', 60), innings('away', 50)] },
    { homeId: 'B', awayId: 'C', result: win('home'), innings: [innings('away', 20), innings('home', 90)] },
  ]);
  expect(rows.map(({ teamId }) => teamId)).toEqual(['B', 'A', 'C']);
});

it('counts a super over as a win, but not its runs', () => {
  const [first, second] = table(
    [{ homeId: 'A', awayId: 'B', result: win('away', { superOver: 1 }), innings: [innings('home', 40), innings('away', 40), innings('away', 20, { superOver: 1 }), innings('home', 2, { superOver: 1 })] }],
    ['A', 'B'],
  );
  expect(first).toMatchObject({ teamId: 'B', won: 1, points: 3, netRunRate: 0 });
  expect(second).toMatchObject({ teamId: 'A', lost: 1, points: 0, netRunRate: 0 });
});

it('shares the points of a tie, and lists teams that have not played', () => {
  const rows = table([{ homeId: 'A', awayId: 'B', result: { type: 'TIE', winner: null }, innings: [innings('home', 40), innings('away', 40)] }]);
  expect(rows.map(({ teamId, tied, points: total }) => [teamId, tied, total])).toEqual([['A', 1, 1], ['B', 1, 1], ['C', 0, 0]]);
});
