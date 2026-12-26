import { describe, expect, it } from 'vitest';
import { computeInnings } from '@cricket/shared';
import {
  ball, bowler, bye, dots, four, legBye, noBall, opening, setupWith, six, swap, wide,
} from './helpers.js';

const play = (events, options) => computeInnings(setupWith(options), [...opening, ...events]);

describe('runs and strike', () => {
  it.each([[0, 'bat1'], [1, 'bat2'], [2, 'bat1'], [3, 'bat2'], [5, 'bat2']])(
    'after %i runs the striker is %s',
    (runs, striker) => expect(play([ball(runs)]).strikerId).toBe(striker),
  );

  it('changes ends after an over', () => {
    expect(play(dots(6))).toMatchObject({ strikerId: 'bat2', bowlerId: null, needsBowler: true });
  });

  it('keeps the same striker after a single off the last ball', () => {
    expect(play([...dots(5), ball(1)]).strikerId).toBe('bat1');
  });

  it('counts only direct boundaries as fours and sixes', () => {
    const [batter] = play([four, six, ball(4), ball(6)]).batters;
    expect(batter).toMatchObject({ runs: 20, balls: 4, fours: 1, sixes: 1, strikeRate: 500 });
  });

  it('swaps strike on request', () => {
    expect(play([swap])).toMatchObject({ strikerId: 'bat2', nonStrikerId: 'bat1', runs: 0 });
  });
});

describe('extras', () => {
  it('adds a wide without using a ball', () => {
    const s = play([wide()]);
    expect(s).toMatchObject({ runs: 1, legalBalls: 0, strikerId: 'bat1' });
    expect(s.batters[0].balls).toBe(0);
    expect(s.bowlers[0]).toMatchObject({ runs: 1, wides: 1, legalBalls: 0 });
  });

  it('counts runs taken on a wide as wides and rotates strike', () => {
    const s = play([wide(1)]);
    expect(s).toMatchObject({ runs: 2, strikerId: 'bat2' });
    expect(s.extras).toMatchObject({ wides: 2, total: 2 });
    expect(s.bowlers[0].runs).toBe(2);
  });

  it('splits a no-ball between the penalty and the batter', () => {
    const s = play([noBall(4, { boundary: true })]);
    expect(s).toMatchObject({ runs: 5, legalBalls: 0 });
    expect(s.extras.noBalls).toBe(1);
    expect(s.batters[0]).toMatchObject({ runs: 4, balls: 1, fours: 1 });
    expect(s.bowlers[0]).toMatchObject({ runs: 5, noBalls: 1 });
  });

  it('charges the bowler only the penalty for byes off a no-ball', () => {
    const s = play([noBall(2, { runsFrom: 'BYE' })]);
    expect(s.runs).toBe(3);
    expect(s.extras).toMatchObject({ noBalls: 1, byes: 2 });
    expect(s.bowlers[0].runs).toBe(1);
    expect(s.batters[0].runs).toBe(0);
  });

  it('does not charge byes or leg byes to the bowler or credit the batter', () => {
    const s = play([bye(1), legBye(2)]);
    expect(s).toMatchObject({ runs: 3, legalBalls: 2, strikerId: 'bat2' });
    expect(s.extras).toMatchObject({ byes: 1, legByes: 2, total: 3 });
    expect(s.bowlers[0].runs).toBe(0);
    expect(s.batters.map((b) => [b.runs, b.balls])).toEqual([[0, 1], [0, 1]]);
  });
});

describe('free hits', () => {
  it('follows a no-ball and ends after a legal ball', () => {
    expect(play([noBall()]).freeHit).toBe(true);
    expect(play([noBall(), ball()]).freeHit).toBe(false);
  });

  it('carries over a wide or another no-ball', () => {
    expect(play([noBall(), wide()]).freeHit).toBe(true);
    expect(play([noBall(), noBall()]).freeHit).toBe(true);
  });

  it('does not apply when the rule is off', () => {
    expect(play([noBall()], { rules: { freeHitOnNoBall: false } }).freeHit).toBe(false);
  });
});

describe('overs and bowlers', () => {
  it('needs six legal balls, not six deliveries', () => {
    const s = play([wide(), noBall(), ...dots(5)]);
    expect(s).toMatchObject({ oversText: '0.5', bowlerId: 'bowl1' });
  });

  it('awards a maiden when only byes are scored, but not after a wide', () => {
    expect(play([...dots(5), bye(4)]).bowlers[0].maidens).toBe(1);
    expect(play([wide(), ...dots(6)]).bowlers[0].maidens).toBe(0);
  });

  it('gives no maiden for a shared over', () => {
    const s = play([...dots(3), bowler('bowl2'), ...dots(3)]);
    expect(s.bowlers.map((b) => [b.oversText, b.maidens])).toEqual([['0.3', 0], ['0.3', 0]]);
  });

  it('stops either bowler of a shared over from bowling the next one', () => {
    const over = [...dots(3), bowler('bowl2'), ...dots(3)];
    expect(() => play([...over, bowler('bowl1')])).toThrow(/two overs in a row/);
    expect(() => play([...over, bowler('bowl2')])).toThrow(/two overs in a row/);
  });

  it('enforces the bowler quota', () => {
    const events = [...dots(6), bowler('bowl2'), ...dots(6), bowler('bowl1')];
    expect(() => play(events, { rules: { maxOversPerBowler: 1 } })).toThrow(/already bowled 1/);
    expect(() => play(events, { rules: { maxOversPerBowler: null } })).not.toThrow();
  });

  it('needs a bowler before each over', () => {
    expect(() => play([...dots(6), ball()])).toThrow(/Choose a bowler/);
  });

  it('supports other over lengths', () => {
    const s = play([...dots(4)], { rules: { ballsPerOver: 4 } });
    expect(s).toMatchObject({ oversText: '1.0', needsBowler: true });
  });
});
