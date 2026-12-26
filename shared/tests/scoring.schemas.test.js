import { describe, expect, it } from 'vitest';
import { RULES_PRESETS, rulesSchema, scoringEventSchema } from '@cricket/shared';

const valid = (event) => scoringEventSchema.safeParse(event).success;

describe('rulesSchema', () => {
  it.each(Object.entries(RULES_PRESETS))('accepts the %s preset', (name, preset) => {
    expect(rulesSchema.parse(preset)).toEqual(preset);
  });

  it('turns free hits on for ICC T20 and off for box cricket', () => {
    expect(RULES_PRESETS.ICC_T20.freeHitOnNoBall).toBe(true);
    expect(RULES_PRESETS.BOX_CRICKET.freeHitOnNoBall).toBe(false);
  });

  it('rejects a bowler limit that leaves overs unbowled', () => {
    const rules = { ...RULES_PRESETS.ICC_T20, maxOversPerBowler: 1 };
    expect(rulesSchema.safeParse(rules).success).toBe(false);
  });
});

it('rejects two walls with the same id', () => {
  const wall = { id: 'side', label: 'Side wall', runs: 1 };
  const withWalls = (...wallZones) => rulesSchema.safeParse({ ...RULES_PRESETS.BOX_CRICKET, wallZones });
  expect(withWalls(wall, { ...wall, id: 'back' }).success).toBe(true);
  expect(withWalls(wall, wall).success).toBe(false);
});

describe('scoringEventSchema', () => {
  it('fills in delivery defaults', () => {
    expect(scoringEventSchema.parse({ type: 'DELIVERY' })).toEqual({
      type: 'DELIVERY', kind: 'LEGAL', runs: 0, runsFrom: 'BAT', boundary: false, wallZoneId: null,
      wicket: null,
    });
  });

  it('needs the player and the end for a run out', () => {
    expect(valid({ type: 'DELIVERY', wicket: { kind: 'RUN_OUT' } })).toBe(false);
    const wicket = { kind: 'RUN_OUT', playerOutId: 'p1', end: 'BOWLER' };
    expect(valid({ type: 'DELIVERY', wicket })).toBe(true);
  });

  it.each([
    { type: 'DELIVERY', runs: -1 },
    { type: 'DELIVERY', runs: 1.5 },
    { type: 'DELIVERY', runs: 3, boundary: true },
    { type: 'DELIVERY', surprise: true },
    { type: 'BATTER_IN' },
    { type: 'NONSENSE' },
  ])('rejects %j', (event) => expect(valid(event)).toBe(false));
});
