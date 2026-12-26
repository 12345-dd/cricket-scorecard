import { describe, expect, it } from 'vitest';
import {
  createFixturesSchema, matchDetailsSchema, minimumSide, pairKey, roundRobin, RULES_PRESETS, slotFor,
} from '@cricket/shared';

const teams = (count) => Array.from({ length: count }, (_, i) => `t${i}`);

describe('roundRobin', () => {
  it.each([2, 3, 4, 5, 8, 11, 12])('pairs %i teams once each', (count) => {
    const pairs = roundRobin(teams(count));
    expect(pairs).toHaveLength((count * (count - 1)) / 2);
    expect(new Set(pairs.map(([a, b]) => pairKey(a, b))).size).toBe(pairs.length);
    expect(pairs.every(([a, b]) => a !== b)).toBe(true);
  });

  it('uses each team once before any plays again', () => {
    expect(new Set(roundRobin(teams(8)).slice(0, 4).flat()).size).toBe(8);
  });

  it('has nothing to pair with fewer than two teams', () => {
    expect([roundRobin([]), roundRobin(['a'])]).toEqual([[], []]);
  });
});

describe('slotFor', () => {
  const plan = { startsOn: '2027-01-30', startsAt: '18:30', minutesApart: 75, matchesPerDay: 3 };

  it('fills a day, then moves to the next, across a month end', () => {
    expect([0, 1, 2, 3, 6].map((i) => slotFor(i, plan))).toEqual([
      { playsOn: '2027-01-30', startsAt: '18:30' },
      { playsOn: '2027-01-30', startsAt: '19:45' },
      { playsOn: '2027-01-30', startsAt: '21:00' },
      { playsOn: '2027-01-31', startsAt: '18:30' },
      { playsOn: '2027-02-01', startsAt: '18:30' },
    ]);
  });

  it('leaves dates out when there is no first day', () => {
    expect(slotFor(4, { ...plan, startsOn: null })).toEqual({ playsOn: null, startsAt: null });
  });

  it('refuses a day that runs past midnight', () => {
    expect(createFixturesSchema.safeParse(plan).success).toBe(true);
    expect(createFixturesSchema.safeParse({ ...plan, matchesPerDay: 6 }).success).toBe(false);
  });
});

it('needs a day before a time', () => {
  const match = { playsOn: null, startsAt: '18:30', scorerId: null };
  expect(matchDetailsSchema.safeParse(match).success).toBe(false);
  expect(matchDetailsSchema.safeParse({ ...match, playsOn: '2027-01-30' }).success).toBe(true);
  expect(matchDetailsSchema.safeParse({ ...match, startsAt: null }).success).toBe(true);
});

it('works out the fewest players who can bowl the innings', () => {
  expect(minimumSide(RULES_PRESETS.BOX_CRICKET)).toBe(3);
  expect(minimumSide(RULES_PRESETS.ICC_T20)).toBe(5);
  expect(minimumSide({ ...RULES_PRESETS.ICC_T20, maxOversPerBowler: null })).toBe(2);
});
