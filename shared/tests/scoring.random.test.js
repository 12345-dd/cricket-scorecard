import { describe, expect, it } from 'vitest';
import {
  computeInnings, computeInningsFromLog, RULES_PRESETS, undoLastAction,
} from '@cricket/shared';
import { randomInnings } from './random.innings.js';

const BOX = {
  ...RULES_PRESETS.BOX_CRICKET,
  rebowlWides: false,
  wicketPenaltyRuns: 5,
  wallZones: [
    { id: 'side', label: 'Side wall', runs: 1 },
    { id: 'back', label: 'Back wall', runs: 2 },
    { id: 'front', label: 'Front wall', runs: 4 },
  ],
};
const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);

describe.each([
  ['ICC T20', RULES_PRESETS.ICC_T20, undefined],
  ['box cricket', BOX, { from: 10, spread: 30 }],
])('200 random %s innings', (name, rules, chase) => {
  it('always balance, and replay to the same scorecard', () => {
    const endings = new Set();
    let lastManSeen = 0;

    for (let seed = 1; seed <= 200; seed += 1) {
      const { setup, events, live } = randomInnings(seed, rules, chase);
      const s = computeInnings(setup, events);
      const { extras } = s;
      endings.add(s.endReason);
      if (s.wickets >= setup.battingLineup.length - 1) lastManSeen += 1;

      expect(s, `seed ${seed}`).toEqual(live);
      expect(sum(s.batters, 'runs') + extras.total - s.wicketDeductions, `seed ${seed}`).toBe(s.runs);
      expect(
        sum(s.bowlers, 'runs') + extras.byes + extras.legByes + extras.penalties - s.wicketDeductions,
      ).toBe(s.runs);
      expect(sum(s.overs, 'runs') + extras.penalties - s.wicketDeductions).toBe(s.runs);
      expect(s.overs.at(-1).totalAfter).toBe(s.runs);
      expect(s.wicketDeductions).toBe(s.wickets * rules.wicketPenaltyRuns);
      expect(sum(s.bowlers, 'legalBalls')).toBe(s.legalBalls);
      expect(s.batters.filter((b) => b.status === 'OUT')).toHaveLength(s.wickets);
      expect(s.fallOfWickets).toHaveLength(s.wickets);
    }
    expect([...endings].sort()).toEqual(['ALL_OUT', 'OVERS_COMPLETE', 'TARGET_REACHED']);
    expect(lastManSeen).toBeGreaterThan(0);
  });

  it('undo returns to exactly the scorecard before the last step', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const { setup, events } = randomInnings(seed, rules, chase);
      const log = events.map(({ id, ...event }) => ({ id, event }));
      for (let step = 1; step <= Math.min(10, events.length); step += 1) {
        log.push({ id: `undo${step}`, event: undoLastAction(log) });
        const expected = computeInnings(setup, events.slice(0, -step));
        expect(computeInningsFromLog(setup, log), `seed ${seed}, undo ${step}`).toEqual(expected);
      }
    }
  });
});
