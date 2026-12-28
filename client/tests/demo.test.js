import { DISMISSAL } from '@cricket/shared';
import { expect, it } from 'vitest';
import { DEMO_MATCH, DEMO_WICKETS, demoMatch, demoReducer, demoState, newDemo, wicketFor } from '../src/features/demo/demo.js';
import { makeBall, PLAIN } from '../src/features/scoring/ball.js';

const now = ({ history }) => demoState(history.at(-1)).innings[1];
const score = (demo, what) => demoReducer(demo, { type: 'ball', event: makeBall(PLAIN, what, DEMO_MATCH.rules, now(demo)) });
const six = { runs: 6, boundary: true };

it('starts two overs from the end of a close chase', () => {
  const innings = now(newDemo());
  expect(innings).toMatchObject({ side: 'away', ballsRemaining: 12, needsBatter: false, needsBowler: false });
  expect(innings.runsNeeded).toBeGreaterThan(12);
  expect(innings.runsNeeded).toBeLessThan(30);
});

it('sends in the next batter and bowler by itself', () => {
  let demo = newDemo();
  const { strikerId } = now(demo);
  demo = score(demo, { wicket: { kind: DISMISSAL.BOWLED } });
  expect(now(demo).needsBatter).toBe(false);
  expect(now(demo).strikerId).not.toBe(strikerId);
  for (let ball = 0; ball < 5; ball += 1) demo = score(demo, { runs: 0 });
  expect(now(demo)).toMatchObject({ ballsRemaining: 6, needsBowler: false });
});

it('can be won, lost to wickets and lost to time', () => {
  const playOut = (what) => {
    let demo = newDemo();
    for (let ball = 0; ball < 12; ball += 1) demo = score(demo, typeof what === 'function' ? what(now(demo)) : what);
    return demoMatch(demo.history.at(-1)).result;
  };
  expect(playOut(six).winner).toBe('away');
  expect(playOut({ runs: 0 }).winner).toBe('home');
  for (const kind of DEMO_WICKETS) expect(playOut((innings) => ({ wicket: wicketFor(kind, innings) })).winner).toBe('home');
});

it('undoes one tap at a time, and starts again', () => {
  const start = newDemo();
  const one = score(start, six);
  const two = score(one, { wicket: { kind: DISMISSAL.LBW } });
  expect(demoReducer(two, { type: 'undo' }).history).toEqual(one.history);
  expect(demoReducer(two, { type: 'restart' }).history).toEqual(start.history);
  expect(demoReducer(start, { type: 'undo' })).toBe(start);
});

it('never uses an id twice, even after an undo', () => {
  const one = score(newDemo(), six);
  const again = score(demoReducer(one, { type: 'undo' }), six);
  expect(again.history.at(-1).at(-1).id).not.toBe(one.history.at(-1).at(-1).id);
});
