import { describe, expect, it } from 'vitest';
import {
  bowlerProblem, chaseSetup, computeInnings, computeMatch, computeNetRunRate, extendMatch, INNINGS_END, parScore, resourcesLeft, RULES_PRESETS, scoringEventSchema, withOvers,
} from '@cricket/shared';
import { ball, batter, bowler, dots, four, opening, setupWith, six, wicket } from './helpers.js';

const left = (overs, wickets) => {
  const [whole, balls = 0] = String(overs).split('.').map(Number);
  return resourcesLeft(whole * 6 + balls, wickets / 10);
};
const revise = (overs, target) => ({ type: 'OVERS_REVISED', overs, ...(target && { target }) });
const close = (reason) => ({ type: 'INNINGS_CLOSED', reason });

// Worked examples from the ICC's own guide to the Standard Edition.
describe('against the ICC guide', () => {
  it('example 2: the chase starts late', () => {
    expect(parScore(212, left(45, 0), left(35, 0)) + 1).toBe(185);
  });

  it('examples 3 and 4: the chase is interrupted twice and then ended', () => {
    let second = 100 - (left(38, 1) - left(28, 1));
    expect(second).toBeCloseTo(86.8, 5);
    expect(parScore(250, 100, second) + 1).toBe(218);
    second -= left(18, 3) - left(16, 3);
    expect(parScore(250, 100, second) + 1).toBe(209);
    second -= left(7.4, 6);
    expect(parScore(250, 100, second)).toBe(159);
  });

  it('examples 5 and 6: the first innings ends mid-over', () => {
    const first = 100 - left(2.5, 8);
    expect(first).toBeCloseTo(93.1, 1);
    let second = left(33, 0);
    expect(parScore(226, first, second) + 1).toBe(194);
    second -= left(8, 2) - left(3, 2);
    expect(parScore(226, first, second) + 1).toBe(158);
  });

  it('example 1: more resources than the first side raise the target, from an average of 200', () => {
    const first = 100 - (left(30, 3) - left(20, 3));
    expect(first).toBeCloseTo(87.5, 5);
    // The guide uses 245, for first-class sides: 185. With 200 it is 180 + 1.8% of 200 + 1.
    expect(parScore(180, first, left(40, 0)) + 1).toBe(184);
  });
});

it('never gives more resources for fewer balls or fewer wickets', () => {
  for (let balls = 1; balls <= 300; balls += 1) {
    for (let lost = 0; lost < 10; lost += 1) {
      expect(resourcesLeft(balls, lost / 10)).toBeGreaterThanOrEqual(resourcesLeft(balls - 1, lost / 10));
      expect(resourcesLeft(balls, lost / 10)).toBeGreaterThanOrEqual(resourcesLeft(balls, (lost + 1) / 10));
    }
  }
  expect(resourcesLeft(300, 0)).toBe(100);
  expect(resourcesLeft(60, 1)).toBe(0);
});

describe('fewer overs', () => {
  const rules = { oversPerInnings: 4, maxOversPerBowler: 2 };

  it('ends the innings sooner, and shrinks the bowling limit', () => {
    const state = computeInnings(setupWith({ rules }), [...opening, ball(1), revise(2), ...dots(5), bowler('bowl2'), ...dots(6)]);
    expect(state).toMatchObject({ endReason: 'OVERS_COMPLETE', oversText: '2.0', limits: { oversPerInnings: 2, maxOversPerBowler: 1 } });
    expect(withOvers({ ...RULES_PRESETS.ICC_T20, extraBowlers: 1, extraBowlerOvers: 6 }, 11)).toMatchObject({ oversPerInnings: 11, maxOversPerBowler: 3, extraBowlerOvers: 4 });
    expect(withOvers({ oversPerInnings: 6, maxOversPerBowler: null }, 3)).toMatchObject({ maxOversPerBowler: null });
    expect(bowlerProblem({ rules: { ...rules, ...state.limits }, overs: state.overs }, 'bowl1').code).toBe('BOWLER_QUOTA');
  });

  it('ends at once when those overs are already bowled', () => {
    expect(computeInnings(setupWith({ rules }), [...opening, ...dots(6), revise(1)])).toMatchObject({ endReason: 'OVERS_COMPLETE' });
  });

  it('refuses what cannot be', () => {
    const run = (...events) => () => computeInnings(setupWith({ rules }), events);
    expect(run(revise(4))).toThrow(/fewer than 4/);
    expect(run(revise(5))).toThrow(/fewer than 4/);
    expect(run(...opening, ...dots(6), bowler('bowl2'), ball(), revise(1))).toThrow(/already in over 2/);
    expect(run(revise(3, 50))).toThrow(/no target/);
    expect(run(close('STOPPED'))).toThrow(/Abandon the match/);
    expect(scoringEventSchema.safeParse(revise(0)).success).toBe(false);
    expect(scoringEventSchema.safeParse(revise(3)).data).toEqual({ type: 'OVERS_REVISED', overs: 3 });
  });
});

describe('a rained-on match', () => {
  const ids = (prefix, size = 3) => Array.from({ length: size }, (_, i) => `${prefix}${i + 1}`);
  const match = {
    rules: { ...RULES_PRESETS.ICC_T20, oversPerInnings: 4, playersPerSide: 3, maxOversPerBowler: 4 },
    toss: { winner: 'home', decision: 'BAT' },
    sides: { home: ids('h'), away: ids('a') },
  };
  const over = (player, ...balls) => [bowler(player), ...balls];
  const quiet = (player) => over(player, four, four, ...dots(4));
  const homeIn = [batter('h1'), batter('h2')];
  const awayIn = [batter('a1'), batter('a2')];
  // 8 an over: 32 from 4 overs.
  const full = [...homeIn, ...quiet('a1'), ...quiet('a2'), ...quiet('a1'), ...quiet('a2')];
  const play = (first, second = [], rest = []) =>
    computeMatch(match, [...first.map((event) => [1, event]), ...second.map((event) => [2, event]), ...rest].map(([innings, event], i) => ({ id: `e${i}`, seq: i + 1, innings, event })));
  const four2 = resourcesLeft(24, 0);

  it('changes nothing when both sides lose the same overs before the start', () => {
    const { innings } = play([revise(2), ...homeIn, ...quiet('a1'), ...quiet('a2')]);
    expect(innings[1]).toMatchObject({ target: 17, revised: null, ballsRemaining: 12 });
  });

  it('lowers the target when the chase is shortened, and names the method', () => {
    const target = Math.floor((32 * resourcesLeft(12, 0)) / four2) + 1;
    expect(play(full, [revise(2)]).innings[1]).toMatchObject({ target, revised: 'DLS', ballsRemaining: 12, revisions: [{ overs: 2, target, ballsBowled: 0 }] });
    const lost = play(full, [revise(2), ...awayIn, ...over('h1', ...dots(6)), ...over('h2', ...dots(6))]);
    expect(lost.result).toEqual({ type: 'WIN', winner: 'home', margin: { runs: target - 1 }, method: 'DLS' });
    const won = play(full, [revise(2), ...awayIn, ...over('h1', six, six, six)]);
    expect(won.result).toMatchObject({ type: 'WIN', winner: 'away', margin: { wickets: 2 }, method: 'DLS' });
  });

  it('raises the target when the first side was cut short', () => {
    const t20 = { ...match, rules: { ...match.rules, oversPerInnings: 20, maxOversPerBowler: null } };
    const overs = (count) => Array.from({ length: count }, (_, i) => quiet(i % 2 ? 'a2' : 'a1')).flat();
    const log = [...homeIn, ...overs(10), revise(12), ...overs(2)].map((event, i) => ({ id: `e${i}`, seq: i + 1, innings: 1, event }));
    // 96 runs with 56.6 - (32.1 - 7.2) = 31.7% of the resources. The chase has 37.6%, worth 11.8 runs more.
    expect(computeMatch(t20, log).innings[1]).toMatchObject({ revised: 'DLS', limits: { oversPerInnings: 12 }, target: 96 + 11 + 1 });
  });

  it('gives the chase the overs the first side had begun when rain ends its innings', () => {
    const { innings, status } = play([...homeIn, ...quiet('a1'), ...over('a2', four, ball()), close('STOPPED')]);
    expect(status).toBe('LIVE');
    expect(innings[1]).toMatchObject({ revised: 'DLS', limits: { oversPerInnings: 2 } });
  });

  it('decides an unfinished chase on the par score', () => {
    const chase = (...balls) => [...awayIn, ...over('h1', ...balls)];
    const { parNow } = play(full, chase(four, ...dots(5))).innings[1];
    expect(parNow).toBe(Math.floor((32 * (four2 - resourcesLeft(18, 0))) / four2));
    const stop = (...balls) => play(full, [...chase(...balls), close('STOPPED')]).result;
    expect(stop(six, four, ...dots(4))).toEqual({ type: 'WIN', winner: 'away', margin: { runs: 10 - parNow }, method: 'DLS' });
    expect(stop(...dots(6))).toEqual({ type: 'WIN', winner: 'home', margin: { runs: parNow }, method: 'DLS' });
    const level = stop(ball(parNow > 6 ? 6 : parNow), ball(Math.max(0, parNow - 6)), ...dots(4));
    expect(level).toMatchObject({ type: 'TIE', method: 'DLS' });
    // A wicket uses up resources, so the par score goes up.
    expect(play(full, chase(four, ...dots(4), wicket('BOWLED'))).innings[1].parNow).toBeGreaterThan(parNow);
  });

  it('takes a target the umpires set, and works on from it', () => {
    const agreed = play(full, [revise(2, 20), ...awayIn]).innings[1];
    expect(agreed).toMatchObject({ target: 20, revised: 'AGREED', runsNeeded: 20 });
    expect(play(full, [revise(4, 25)]).innings[1]).toMatchObject({ target: 25, revised: 'AGREED' });
    const again = play(full, [revise(3, 20), ...awayIn, revise(2)]).innings[1];
    expect(again.revised).toBe('DLS');
    expect(again.target).toBeLessThan(20);
  });

  it('wins at once when the new target is already passed', () => {
    const state = play(full, [...awayIn, ...over('h1', six, six, six, six, ball()), revise(1)]);
    expect(state).toMatchObject({ status: 'COMPLETED', result: { winner: 'away', method: 'DLS' }, innings: [{}, { endReason: INNINGS_END.TARGET_REACHED }] });
  });

  it('adds penalty runs whole, after the target is worked out', () => {
    const plain = play(full, [revise(2)]).innings[1].target;
    const penalty = { type: 'PENALTY_RUNS', awardedTo: 'BOWLING', runs: 5 };
    expect(play(full, [penalty, revise(2)]).innings[1].target).toBe(plain + 5);
    expect(play(full, [revise(2), penalty]).innings[1].target).toBe(plain + 5);
  });

  it('can be undone', () => {
    const log = [...full.map((event) => ({ innings: 1, event })), { innings: 2, event: revise(2) }, { innings: 2, event: { type: 'EVENTS_VOIDED', targetIds: ['e30'] } }];
    const at = log.findIndex(({ innings }) => innings === 2);
    log[at + 1].event.targetIds = [`e${at}`];
    const entries = log.map((entry, i) => ({ id: `e${i}`, seq: i + 1, ...entry }));
    expect(extendMatch(match, [], entries).innings[1]).toMatchObject({ target: 33, revised: null });
  });

  it('is not for super overs', () => {
    const tied = [...awayIn, ...quiet('h1'), ...quiet('h2'), ...quiet('h1'), ...quiet('h2')];
    expect(() => play(full, tied, [[3, batter('a1')], [3, revise(1, 5)]])).toThrow(/super over/);
  });

  it('credits the first side with the par score for net run rate', () => {
    const rateOf = (second) => {
      const { innings } = play(full, second);
      return [computeNetRunRate('H', [{ firstTeamId: 'H', secondTeamId: 'A', first: innings[0], second: innings[1] }]), innings[1]];
    };
    const [shortened, one] = rateOf([revise(2), ...awayIn, ...over('h1', ...dots(6)), ...over('h2', ...dots(6))]);
    expect(shortened).toBeCloseTo((one.target - 1) / 2, 10);
    const [stopped, two] = rateOf([...awayIn, ...over('h1', ...dots(6)), close('STOPPED')]);
    expect(stopped).toBeCloseTo((two.target - 1) / 1, 10);
  });

  it('starts sides of different sizes level', () => {
    const uneven = { ...match, sides: { home: ids('h', 3), away: ids('a', 2) } };
    const log = full.map((event, i) => ({ id: `e${i}`, seq: i + 1, innings: 1, event }));
    const { innings } = computeMatch(uneven, log);
    expect(innings[1]).toMatchObject({ target: 33, revised: null });
    expect(chaseSetup(innings[0]).overs).toBe(4);
  });
});
