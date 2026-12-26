import { describe, expect, it } from 'vitest';
import {
  applyEvent, computeInnings, computeMatchResult, createInnings, pointsForResult,
} from '@cricket/shared';
import {
  ball, batter, bowler, dots, four, opening, retire, setupWith, wicket, wide,
} from './helpers.js';

const play = (events, options) => computeInnings(setupWith(options), [...opening, ...events]);
const oneOver = { oversPerInnings: 1 };

describe('innings end', () => {
  it('moves from not started to in progress to complete', () => {
    expect(play([], { rules: oneOver }).status).toBe('NOT_STARTED');
    expect(play([wide()], { rules: oneOver }).status).toBe('IN_PROGRESS');
    expect(play(dots(6), { rules: oneOver })).toMatchObject({
      status: 'COMPLETED', endReason: 'OVERS_COMPLETE', needsBowler: false, needsBatter: false,
    });
  });

  it('ends when one batter is left', () => {
    const s = play([wicket('BOWLED'), batter('bat3'), wicket('LBW')], { batting: 3 });
    expect(s).toMatchObject({ endReason: 'ALL_OUT', wickets: 2, wicketsInHand: 0 });
  });

  it('ends all out on a retirement', () => {
    expect(play([retire('bat1', true)], { batting: 2 }).endReason).toBe('ALL_OUT');
  });

  it('ends the moment the target is reached, even off a wide', () => {
    expect(play([wide()], { target: 1 })).toMatchObject({
      endReason: 'TARGET_REACHED', runsNeeded: 0, requiredRunRate: null,
    });
  });

  it('is a chase win, not overs complete, when the last ball wins it', () => {
    const s = play([...dots(5), four], { rules: oneOver, target: 4 });
    expect(s.endReason).toBe('TARGET_REACHED');
  });

  it('rejects anything after the end', () => {
    expect(() => play([...dots(6), ball()], { rules: oneOver })).toThrow(/innings is over/);
  });

  it('can be closed by the scorer', () => {
    const s = play([ball(), { type: 'INNINGS_CLOSED', reason: 'NO_BATTERS_LEFT' }]);
    expect(s).toMatchObject({ status: 'COMPLETED', endReason: 'NO_BATTERS_LEFT' });
  });

  it('reports the chase', () => {
    const s = play([four, ...dots(5)], { rules: { oversPerInnings: 3 }, target: 16 });
    expect(s).toMatchObject({ runsNeeded: 12, ballsRemaining: 12, requiredRunRate: 6, runRate: 4 });
  });
});

describe('lineups', () => {
  it('rejects sides that are too small, too big, or overlap', () => {
    expect(() => createInnings(setupWith({ batting: 1 }))).toThrow(/2 to 11/);
    expect(() => createInnings(setupWith({ batting: 12 }))).toThrow(/2 to 11/);
    const setup = setupWith();
    expect(() => createInnings({ ...setup, bowlingLineup: setup.battingLineup })).toThrow(/twice/);
  });
});

describe('purity', () => {
  it('does not change the previous state, even when an event is rejected', () => {
    let state = createInnings(setupWith());
    for (const event of opening) state = applyEvent(state, event);
    const before = structuredClone(state);
    applyEvent(state, four);
    expect(() => applyEvent(state, bowler('nobody'))).toThrow();
    expect(state).toEqual(before);
  });

  it('exposes a stable error code', () => {
    expect(() => play([...dots(6), ball()])).toThrow(
      expect.objectContaining({ name: 'ScoringError', code: 'BOWLER_NEEDED' }),
    );
    expect(() => play([{ type: 'toString' }])).toThrow(
      expect.objectContaining({ code: 'UNKNOWN_EVENT' }),
    );
  });
});

describe('match result', () => {
  const first = play([four, ...dots(5)], { rules: oneOver });
  const chase = (events) => play(events, { rules: oneOver, target: first.runs + 1 });

  it('is undecided until the chase ends', () => {
    expect(computeMatchResult(first)).toBeNull();
    expect(computeMatchResult(first, chase([ball(1)]))).toBeNull();
  });

  it('gives a win by wickets to the chasing side', () => {
    const result = computeMatchResult(first, chase([four, ball(1)]));
    expect(result).toEqual({
      type: 'WIN', winner: 'SECOND', margin: { wickets: 10, ballsRemaining: 4 },
    });
    expect(pointsForResult(result)).toEqual({ first: 0, second: 2 });
  });

  it('gives a win by runs to the defending side', () => {
    const result = computeMatchResult(first, chase([ball(1), ...dots(5)]));
    expect(result).toEqual({ type: 'WIN', winner: 'FIRST', margin: { runs: 3 } });
    expect(pointsForResult(result)).toEqual({ first: 2, second: 0 });
  });

  it('shares points for a tie', () => {
    const result = computeMatchResult(first, chase([four, ...dots(5)]));
    expect(result.type).toBe('TIE');
    expect(pointsForResult(result)).toEqual({ first: 1, second: 1 });
  });

  it('shares points when either innings is abandoned', () => {
    const abandoned = play([ball(), { type: 'INNINGS_CLOSED', reason: 'ABANDONED' }]);
    for (const result of [computeMatchResult(abandoned), computeMatchResult(first, abandoned)]) {
      expect(result.type).toBe('NO_RESULT');
      expect(pointsForResult(result)).toEqual({ first: 1, second: 1 });
    }
  });
});
