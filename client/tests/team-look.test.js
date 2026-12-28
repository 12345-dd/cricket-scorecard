import { expect, it } from 'vitest';
import { teamLook } from '../src/lib/teamLook.js';

const team = (index) => ({ id: `6b31e62a7254488bba9a${(0xa440 + index).toString(16)}` });
const teams = Array.from({ length: 64 }, (_, index) => team(index));

it('keeps the look of a team, and spreads colours over teams made together', () => {
  expect(teamLook(teams[0])).toEqual(teamLook({ ...teams[0], name: 'Renamed' }));
  const counts = Map.groupBy(teams, (one) => teamLook(one).colour);
  expect(counts.size).toBe(8);
  expect(Math.max(...[...counts.values()].map((same) => same.length))).toBeLessThanOrEqual(16);
});

it('never gives both teams in a match the same colour', () => {
  for (const home of teams) for (const away of teams) {
    if (home !== away) expect(teamLook(away, home).colour).not.toBe(teamLook(home).colour);
  }
});
