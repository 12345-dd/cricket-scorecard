import { describe, expect, it } from 'vitest';
import { bowlerProblem, canBeOut, computeInnings } from '@cricket/shared';
import { batter, bowler, dots, setupWith } from './helpers.js';

const over = (id) => [bowler(id), ...dots(6)];
const setup = setupWith({ rules: { oversPerInnings: 6, maxOversPerBowler: 2 }, bowling: 3 });
const stuck = [batter('bat1'), batter('bat2'), ...['bowl1', 'bowl2', 'bowl1', 'bowl2', 'bowl3'].flatMap(over)];

describe('bowling limits', () => {
  it('explains why a player cannot bowl', () => {
    const { overs } = computeInnings(setup, stuck);
    const code = (id) => bowlerProblem({ rules: setup.rules, overs }, id)?.code;
    expect([code('bowl1'), code('bowl3')]).toEqual(['BOWLER_QUOTA', 'CONSECUTIVE_OVERS']);
    expect(bowlerProblem({ rules: setup.rules, overs: overs.slice(0, 1) }, 'bowl2')).toBeNull();
  });

  it('can be broken only when nobody is allowed to bowl', () => {
    const anyway = { ...bowler('bowl3'), exception: true };
    expect(() => computeInnings(setup, [...stuck, bowler('bowl3')])).toThrow(/in a row/);
    expect(computeInnings(setup, [...stuck, anyway, ...dots(6)]).endReason).toBe('OVERS_COMPLETE');
    const early = [...stuck.slice(0, 2), ...over('bowl1'), { ...bowler('bowl1'), exception: true }];
    expect(() => computeInnings(setup, early)).toThrow(/in a row/);
  });
});

describe('canBeOut', () => {
  it('depends on the kind of ball', () => {
    expect(canBeOut('BOWLED', { kind: 'LEGAL', freeHit: false })).toBe(true);
    expect(canBeOut('BOWLED', { kind: 'LEGAL', freeHit: true })).toBe(false);
    expect(canBeOut('STUMPED', { kind: 'WIDE', freeHit: true })).toBe(true);
    expect(canBeOut('CAUGHT', { kind: 'NO_BALL', freeHit: false })).toBe(false);
  });
});
