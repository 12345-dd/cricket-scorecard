import { describe, expect, it } from 'vitest';
import { chaseSetup, computeInnings, computeMatchResult } from '@cricket/shared';
import {
  ball, batter, bowler, bye, dots, four, noBall, opening, retire, runOut, setupWith, swap, wicket, wide,
} from './helpers.js';

const play = (events, options) => computeInnings(setupWith(options), [...opening, ...events]);
const penalty = (awardedTo, runs = 5) => ({ type: 'PENALTY_RUNS', awardedTo, runs });
const mankad = { type: 'NON_STRIKER_RUN_OUT' };
const timedOut = (playerId) => ({ type: 'BATTER_TIMED_OUT', playerId });

describe('last man stands', () => {
  const lms = { batting: 3, rules: { lastManStands: true } };
  const lastMan = [wicket('BOWLED'), batter('bat3'), wicket('BOWLED')];

  it('lets the last batter carry on alone and on strike', () => {
    expect(play(lastMan, lms)).toMatchObject({
      endReason: null, wickets: 2, wicketsInHand: 1, lastManStanding: true, needsBatter: false,
      strikerId: 'bat2', nonStrikerId: null,
    });
  });

  it('does not apply when the rule is off', () => {
    expect(play(lastMan, { batting: 3 }).endReason).toBe('ALL_OUT');
  });

  it('is not triggered while others are still waiting to bat', () => {
    expect(play([wicket('BOWLED')], lms)).toMatchObject({ lastManStanding: false, needsBatter: true });
  });

  it.each([ball(1), bye(3), wide(1), noBall(1)])('rejects odd runs: %j', (event) => {
    expect(() => play([...lastMan, event], lms)).toThrow(/even runs/);
  });

  it('allows even runs, a plain wide and a plain no-ball', () => {
    const s = play([...lastMan, ball(2), four, wide(), noBall()], lms);
    expect(s).toMatchObject({ runs: 8, strikerId: 'bat2' });
  });

  it('keeps the batter on strike after an over or a swap', () => {
    const s = play([...lastMan, swap, ...dots(4)], lms);
    expect(s).toMatchObject({ oversText: '1.0', strikerId: 'bat2', nonStrikerId: null });
  });

  it.each(['STRIKER', 'BOWLER'])('ends when the last batter is run out at the %s end', (end) => {
    const s = play([...lastMan, runOut('bat2', end)], lms);
    expect(s).toMatchObject({ endReason: 'ALL_OUT', wickets: 3, wicketsInHand: 0 });
  });

  it('works when the other batter left is retired hurt, who can still come back', () => {
    const hurt = [retire('bat1', false), batter('bat3'), wicket('BOWLED')];
    expect(play(hurt, lms)).toMatchObject({ strikerId: 'bat2', lastManStanding: true, wickets: 1 });
    expect(play([...hurt, batter('bat1')], lms)).toMatchObject({
      strikerId: 'bat2', nonStrikerId: 'bat1', lastManStanding: false,
    });
  });
});

describe('minus runs', () => {
  const minus5 = { rules: { wicketPenaltyRuns: 5 } };

  it('come off the team total but not the batter or bowler', () => {
    const s = play([four, wicket('BOWLED')], minus5);
    expect(s).toMatchObject({ runs: -1, wicketDeductions: 5 });
    expect(s.batters[0].runs).toBe(4);
    expect(s.bowlers[0].runs).toBe(4);
    expect(s.fallOfWickets[0].runs).toBe(-1);
    expect(s.overs[0]).toMatchObject({ runs: 4, totalAfter: -1 });
  });

  it('do not apply to retiring', () => {
    expect(play([retire('bat1', true)], minus5)).toMatchObject({ runs: 0, wickets: 1 });
  });

  it('can stop a chase being completed on the same ball', () => {
    const s = play([four, runOut('bat1', 'STRIKER', 1)], { ...minus5, target: 5 });
    expect(s).toMatchObject({ endReason: null, runs: 0, runsNeeded: 5 });
  });
});

describe('wides that are not re-bowled', () => {
  const rules = { rebowlWides: false };

  it('score a run and use up a ball, but are not faced by the batter', () => {
    const s = play([wide()], { rules });
    expect(s).toMatchObject({ runs: 1, oversText: '0.1' });
    expect(s.batters[0].balls).toBe(0);
  });

  it('can complete an over', () => {
    expect(play([...dots(5), wide()], { rules })).toMatchObject({ oversText: '1.0', needsBowler: true });
  });

  it('still leave no-balls to be re-bowled', () => {
    expect(play([noBall()], { rules }).legalBalls).toBe(0);
  });
});

describe('wall runs', () => {
  const rules = {
    wallZones: [
      { id: 'side', label: 'Side wall', runs: 1 },
      { id: 'front', label: 'Front wall', runs: 6 },
    ],
  };
  const wall = (id, runs = 0) => ball(runs, { wallZoneId: id });

  it('add to the runs taken without changing the strike', () => {
    const s = play([wall('side')], { rules });
    expect(s).toMatchObject({ runs: 1, strikerId: 'bat1' });
    expect(s.bowlers[0].runs).toBe(1);
    expect(play([wall('side', 1)], { rules })).toMatchObject({ runs: 2, strikerId: 'bat2' });
  });

  it('count as a six when the wall is worth six', () => {
    expect(play([wall('front')], { rules }).batters[0]).toMatchObject({ runs: 6, sixes: 1 });
  });

  it('reject unknown walls and balls that did not come off the bat', () => {
    expect(() => play([wall('roof')], { rules })).toThrow(/not in the match rules/);
    expect(() => play([wide(0, { wallZoneId: 'side' })], { rules })).toThrow(/off the bat/);
    expect(() => play([ball(1, { runsFrom: 'BYE', wallZoneId: 'side' })], { rules })).toThrow(/off the bat/);
    expect(() => play([ball(4, { boundary: true, wallZoneId: 'side' })], { rules })).toThrow(/off the bat/);
    expect(() => play([ball(0, { wallZoneId: 'side', wicket: { kind: 'CAUGHT' } })], { rules })).toThrow(/No runs/);
  });
});

describe('wickets between balls', () => {
  it('runs out the non-striker without using a ball or crediting the bowler', () => {
    const s = play([mankad, batter('bat3')]);
    expect(s).toMatchObject({ wickets: 1, legalBalls: 0, strikerId: 'bat1', nonStrikerId: 'bat3' });
    expect(s.batters[1].dismissal).toEqual({ kind: 'RUN_OUT', bowlerId: null, fielderId: 'bowl1' });
    expect(s.bowlers).toEqual([]);
  });

  it('times out an incoming batter and keeps the place open', () => {
    const s = play([wicket('BOWLED'), timedOut('bat3')]);
    expect(s).toMatchObject({ wickets: 2, needsBatter: true });
    expect(s.batters[2]).toMatchObject({ balls: 0, dismissal: { kind: 'TIMED_OUT' } });
  });

  it('only times out someone who is due in', () => {
    expect(() => play([timedOut('bat3')])).toThrow(/already in/);
    expect(() => play([wicket('BOWLED'), timedOut('bat1')])).toThrow(/already in or out/);
  });

  it('can end the innings', () => {
    expect(play([mankad], { batting: 2 }).endReason).toBe('ALL_OUT');
    expect(play([wicket('BOWLED'), timedOut('bat3')], { batting: 3 }).endReason).toBe('ALL_OUT');
  });
});

describe('penalty runs', () => {
  it('to the batting side are extras not charged to the bowler, and can win the match', () => {
    const s = play([ball(), penalty('BATTING')], { target: 5 });
    expect(s).toMatchObject({ runs: 5, endReason: 'TARGET_REACHED', extras: { penalties: 5, total: 5 } });
    expect(s.bowlers[0].runs).toBe(0);
  });

  it('to the bowling side in the first innings start their chase', () => {
    const first = play([four, penalty('BOWLING'), ...dots(5)], { rules: { oversPerInnings: 1 } });
    expect(first).toMatchObject({ runs: 4, penaltyRunsConceded: 5 });
    expect(chaseSetup(first)).toMatchObject({ target: 5, penaltyRuns: 5 });
    const second = computeInnings({ ...setupWith(), ...chaseSetup(first) }, []);
    expect(second).toMatchObject({ runs: 5, extras: { penalties: 5 } });
  });

  it('to the bowling side in the chase raise the target and the winning margin', () => {
    const rules = { oversPerInnings: 1 };
    const first = play([four, ...dots(5)], { rules });
    const second = play([penalty('BOWLING'), four, ...dots(5)], { rules, target: 5 });
    expect(second.target).toBe(10);
    expect(computeMatchResult(first, second)).toMatchObject({ winner: 'FIRST', margin: { runs: 5 } });
  });
});

it('a shared bowler limit still applies under local rules', () => {
  const events = [...dots(5), wide(), bowler('bowl2'), ...dots(6), bowler('bowl1')];
  expect(() => play(events, { rules: { rebowlWides: false, maxOversPerBowler: 1 } })).toThrow(/already bowled/);
});
