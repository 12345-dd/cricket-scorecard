import { DISMISSAL, EVENT } from '@cricket/shared';
import { describe, expect, it } from 'vitest';
import { buildScorecard, extrasText, howOut, standouts, topBatter, topBowler } from '../src/features/matches/scorecard.js';

const names = new Map([['a', 'Asha'], ['d', 'Dev']]);
const out = (kind, bowlerId = null, fielderId = null) => howOut({ status: 'OUT', dismissal: { kind, bowlerId, fielderId } }, names, true);

describe('howOut', () => {
  it('names the bowler and fielder', () => {
    expect(out(DISMISSAL.BOWLED, 'a')).toBe('b Asha');
    expect(out(DISMISSAL.CAUGHT, 'a', 'd')).toBe('c Dev b Asha');
    expect(out(DISMISSAL.CAUGHT, 'a', 'a')).toBe('c & b Asha');
    expect(out(DISMISSAL.CAUGHT, 'a')).toBe('caught, b Asha');
    expect(out(DISMISSAL.STUMPED, 'a', 'd')).toBe('st Dev b Asha');
    expect(out(DISMISSAL.RUN_OUT, null, 'd')).toBe('run out (Dev)');
    expect(out(DISMISSAL.RUN_OUT)).toBe('run out');
  });

  it('has text for every way of getting out', () => {
    const texts = Object.values(DISMISSAL).map((kind) => out(kind, 'a', 'd'));
    expect(new Set(texts).size).toBe(texts.length);
    expect(out(DISMISSAL.TIMED_OUT)).toBe('timed out');
  });

  it('tells batting, not out and retired hurt apart', () => {
    expect(howOut({ status: 'BATTING' }, names, false)).toBe('batting');
    expect(howOut({ status: 'BATTING' }, names, true)).toBe('not out');
    expect(howOut({ status: 'RETIRED_HURT' }, names, true)).toBe('retired hurt');
  });
});

it('lists only the extras there were, and runs taken off for wickets', () => {
  const extras = { wides: 3, noBalls: 0, byes: 0, legByes: 1, penalties: 0 };
  expect(extrasText({ extras, wicketDeductions: 10 })).toBe('wides 3, leg byes 1, wickets −10');
  expect(extrasText({ extras: { ...extras, wides: 0, legByes: 0 }, wicketDeductions: 0 })).toBe('');
});

it('picks the best batter and bowler', () => {
  expect(topBatter([{ runs: 20, balls: 15 }, { runs: 20, balls: 9 }]).balls).toBe(9);
  expect(topBatter([{ runs: 0, balls: 3 }])).toBeNull();
  expect(topBowler([{ wickets: 2, runs: 20 }, { wickets: 2, runs: 11 }, { wickets: 0, runs: 1 }]).runs).toBe(11);
  expect(topBowler([{ wickets: 0, runs: 1 }])).toBeNull();
});

describe('buildScorecard', () => {
  const side = (letter) => [1, 2, 3, 4].map((number) => ({ id: `${letter}${number}`, name: `${letter}${number}` }));
  const rules = { oversPerInnings: 2, ballsPerOver: 6, playersPerSide: 4, maxOversPerBowler: 1, wideRuns: 1, noBallRuns: 1, freeHitOnNoBall: true, rebowlWides: true, lastManStands: false, wicketPenaltyRuns: 0, wallZones: [] };
  const match = { rules, toss: { winner: 'away', decision: 'BAT' }, sides: { home: side('h'), away: side('w') } };
  const logOf = (...events) => events.map((event, index) => ({ id: `e${index}`, seq: index + 1, innings: 1, event }));
  const log = logOf(
    { type: EVENT.BATTER_IN, playerId: 'w1' },
    { type: EVENT.BATTER_IN, playerId: 'w2' },
    { type: EVENT.BOWLER_CHANGED, playerId: 'h4' },
    { type: EVENT.DELIVERY, runs: 4, boundary: true },
    { type: EVENT.DELIVERY, runs: 0, wicket: { kind: DISMISSAL.CAUGHT, fielderId: 'h2' } },
    { type: EVENT.BATTER_IN, playerId: 'w3' },
  );

  it('shows batters in order, then those yet to bat', () => {
    const [[first, second]] = buildScorecard(match, log);
    expect(first.side).toBe('away');
    expect(first.batting.map((row) => [row.playerId, row.howOut])).toEqual([['w1', 'c h2 b h4'], ['w2', 'batting'], ['w3', 'batting'], ['w4', 'yet to bat']]);
    expect(first.batting[0]).toMatchObject({ isTop: true, boundaryRuns: 4, fall: { wicket: 1, runs: 4 } });
    expect(first.batting[2]).toMatchObject({ onStrike: true });
    expect(first.bowling).toMatchObject([{ playerId: 'h4', isTop: true, isBowling: true, wickets: 1 }]);
    expect(first.overs[0].bowlers).toBe('h4');
    expect(second).toMatchObject({ side: 'home', started: false, bowling: [], overs: [] });
    expect(second.batting).toHaveLength(4);
  });

  it('gives the standouts of innings that have started', () => {
    const best = standouts(buildScorecard(match, log));
    expect(best.map(({ batter, bowler }) => [batter.playerId, bowler.playerId])).toEqual([['w1', 'h4']]);
  });
});
