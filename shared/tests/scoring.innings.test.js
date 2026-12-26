import { describe, expect, it } from 'vitest';
import {
  applyEvent, computeInnings, computeMatchResult, createInnings, pointsForResult, toSnapshot,
} from '@cricket/shared';
import {
  ball, batter, bowler, dots, four, noBall, opening, retire, setupWith, wicket, wide,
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

// Small seeded generator so a failure can be reproduced.
function randomFrom(seed) {
  let x = seed;
  return (n) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return Math.floor((x / 2 ** 32) * n);
  };
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

function randomInnings(seed) {
  const pick = randomFrom(seed);
  const setup = setupWith({ target: seed % 2 ? 60 + pick(80) : null });
  const events = [];
  // Frozen, so changing an earlier state throws.
  let state = deepFreeze(createInnings(setup));
  const add = (event) => {
    state = deepFreeze(applyEvent(state, event));
    events.push(event);
  };
  let nextBatter = 0;
  while (!state.endReason) {
    if (!state.strikerId || !state.nonStrikerId) add(batter(setup.battingLineup[nextBatter++]));
    else if (!state.bowlerId) add(bowler(setup.bowlingLineup[state.overs.length % 5]));
    else {
      const roll = pick(20);
      if (roll === 0) add(wide(pick(3)));
      else if (roll === 1) add(noBall(pick(5), { runsFrom: ['BAT', 'BYE', 'LEG_BYE'][pick(3)] }));
      else if (roll === 2) {
        const out = pick(2) ? state.strikerId : state.nonStrikerId;
        add(ball(pick(3), {
          wicket: { kind: 'RUN_OUT', playerOutId: out, end: pick(2) ? 'STRIKER' : 'BOWLER' },
        }));
      } else if (roll === 3 && !state.freeHit) add(wicket('CAUGHT'));
      else add(ball(pick(7), { runsFrom: ['BAT', 'BAT', 'BYE', 'LEG_BYE'][pick(4)] }));
    }
  }
  return { setup, events, live: toSnapshot(state) };
}

describe('200 random innings', () => {
  it('always balance, and replay to the same scorecard', () => {
    const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
    const endings = new Set();

    for (let seed = 1; seed <= 200; seed += 1) {
      const { setup, events, live } = randomInnings(seed);
      const s = computeInnings(setup, events);
      endings.add(s.endReason);

      expect(s, `seed ${seed}`).toEqual(live);
      expect(sum(s.batters, 'runs') + s.extras.total, `seed ${seed}`).toBe(s.runs);
      expect(sum(s.bowlers, 'runs') + s.extras.byes + s.extras.legByes).toBe(s.runs);
      expect(sum(s.overs, 'runs')).toBe(s.runs);
      expect(sum(s.bowlers, 'legalBalls')).toBe(s.legalBalls);
      expect(s.batters.filter((b) => b.status === 'OUT')).toHaveLength(s.wickets);
      expect(s.fallOfWickets).toHaveLength(s.wickets);
    }
    expect([...endings].sort()).toEqual(['ALL_OUT', 'OVERS_COMPLETE', 'TARGET_REACHED']);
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
