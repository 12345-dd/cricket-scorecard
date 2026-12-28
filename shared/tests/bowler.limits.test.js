import { describe, expect, it } from 'vitest';
import {
  bowlerProblem, canBeOut, computeInnings, describeRules, isExtraOver, minimumSide, RULES_PRESETS, rulesSchema,
} from '@cricket/shared';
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

describe('bowlers who may bowl more', () => {
  const rules = { ...RULES_PRESETS.BOX_CRICKET, oversPerInnings: 8, maxOversPerBowler: 1, extraBowlers: 1, extraBowlerOvers: 3 };
  const extraSetup = setupWith({ rules, bowling: 6 });
  const after = (...bowlers) => computeInnings(extraSetup, [batter('bat1'), batter('bat2'), ...bowlers.flatMap(over)]);
  const code = ({ overs }, id, changes) => bowlerProblem({ rules: { ...rules, ...changes }, overs }, id)?.code ?? null;

  it('lets that many go past the limit, up to their own', () => {
    const early = after('bowl1', 'bowl2');
    expect([code(early, 'bowl1'), isExtraOver({ rules, overs: early.overs }, 'bowl1')]).toEqual([null, true]);
    const used = after('bowl1', 'bowl2', 'bowl1', 'bowl3');
    expect([code(used, 'bowl1'), code(used, 'bowl2'), code(used, 'bowl4')]).toEqual([null, 'BOWLER_QUOTA', null]);
    expect(code(used, 'bowl2', { extraBowlers: 2 })).toBeNull();
    expect(code(after('bowl1', 'bowl2', 'bowl1', 'bowl3', 'bowl1', 'bowl4'), 'bowl1')).toBe('BOWLER_QUOTA');
  });

  it('counts a part over as the extra one', () => {
    const events = [batter('bat1'), batter('bat2'), ...over('bowl1'), ...over('bowl2'), bowler('bowl1'), ...dots(2)];
    const state = computeInnings(extraSetup, events);
    expect([code(state, 'bowl1'), code(state, 'bowl2')]).toEqual([null, 'CONSECUTIVE_OVERS']);
    expect(code(computeInnings(extraSetup, [...events, bowler('bowl3'), ...dots(4), ...over('bowl4')]), 'bowl2')).toBe('BOWLER_QUOTA');
  });

  it('means nobody in rules saved before the option', () => {
    const { extraBowlers, extraBowlerOvers, ...old } = rules;
    expect(bowlerProblem({ rules: old, overs: after('bowl1', 'bowl2').overs }, 'bowl1').code).toBe('BOWLER_QUOTA');
    expect(rulesSchema.parse(old)).toMatchObject({ extraBowlers: 0, extraBowlerOvers: null });
    expect(minimumSide(old)).toBe(8);
  });

  it('counts towards the fewest players, and is explained', () => {
    expect([minimumSide(rules), minimumSide({ ...rules, extraBowlers: 2 })]).toEqual([6, 4]);
    expect(describeRules(rules)).toContain('Each bowler can bowl 1 over, but 1 can bowl 3');
    expect(rulesSchema.safeParse({ ...rules, playersPerSide: 6 }).success).toBe(true);
    expect(rulesSchema.safeParse({ ...rules, playersPerSide: 5 }).success).toBe(false);
    expect(rulesSchema.safeParse({ ...rules, extraBowlerOvers: 1 }).error.issues[0].path).toEqual(['extraBowlerOvers']);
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
