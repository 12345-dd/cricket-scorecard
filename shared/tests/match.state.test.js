import { describe, expect, it } from 'vitest';
import { computeMatch, extendMatch, RULES_PRESETS, sideBattingFirst } from '@cricket/shared';
import { ball, batter, bowler, dots, four, six, wicket } from './helpers.js';

const ids = (prefix, size) => Array.from({ length: size }, (_, i) => `${prefix}${i + 1}`);
const match = {
  rules: { ...RULES_PRESETS.ICC_T20, oversPerInnings: 1, playersPerSide: 3 },
  toss: { winner: 'home', decision: 'BOWL' },
  sides: { home: ids('h', 3), away: ids('a', 3) },
};
// [innings, event] pairs to a numbered log.
const logOf = (...items) => items.map(([innings, event], i) => ({ id: `e${i + 1}`, seq: i + 1, innings, event }));
const inInnings = (number, ...events) => events.map((event) => [number, event]);
const first = inInnings(1, batter('a1'), batter('a2'), bowler('h1'), four, ...dots(5));
const chaseStart = inInnings(2, batter('h1'), batter('h2'), bowler('a1'));

describe('sideBattingFirst', () => {
  it('follows the toss', () => {
    expect(sideBattingFirst({ winner: 'home', decision: 'BAT' })).toBe('home');
    expect(sideBattingFirst({ winner: 'home', decision: 'BOWL' })).toBe('away');
    expect(sideBattingFirst({ winner: 'away', decision: 'BOWL' })).toBe('home');
  });
});

describe('computeMatch', () => {
  it('goes from toss to live to a result', () => {
    expect(computeMatch(match, [])).toMatchObject({ status: 'TOSS', result: null, innings: [{ side: 'away', runs: 0 }] });
    expect(computeMatch(match, logOf(first[0])).status).toBe('LIVE');
    const between = computeMatch(match, logOf(...first));
    expect(between).toMatchObject({ status: 'LIVE', innings: [{ side: 'away', runs: 4 }, { side: 'home', target: 5, needsBatter: true }] });
    const won = computeMatch(match, logOf(...first, ...chaseStart, [2, six]));
    expect(won).toMatchObject({ status: 'COMPLETED', result: { type: 'WIN', winner: 'home', margin: { wickets: 2, ballsRemaining: 5 } } });
  });

  it('names the side that defended its total, and calls a tie', () => {
    const chase = (...balls) => computeMatch(match, logOf(...first, ...chaseStart, ...inInnings(2, ...balls))).result;
    expect(chase(...dots(6))).toEqual({ type: 'WIN', winner: 'away', margin: { runs: 4 } });
    expect(chase(four, ...dots(5))).toEqual({ type: 'TIE', winner: null, margin: null });
  });

  it('ends with no result when the first innings is abandoned', () => {
    const log = logOf(...first.slice(0, 4), [1, { type: 'INNINGS_CLOSED', reason: 'ABANDONED' }]);
    expect(computeMatch(match, log)).toMatchObject({ status: 'COMPLETED', result: { type: 'NO_RESULT' } });
    expect(computeMatch(match, log).innings).toHaveLength(1);
  });

  it('changes the target when a first innings ball is corrected later', () => {
    const fix = { type: 'EVENTS_REPLACED', targetIds: ['e4'], replacements: [ball(2)] };
    const state = computeMatch(match, logOf(...first, ...chaseStart, [1, fix]));
    expect(state.innings[1].target).toBe(3);
  });

  it('keeps the first innings closed while the second has begun', () => {
    const undo = (...targetIds) => ({ type: 'EVENTS_VOIDED', targetIds });
    expect(() => computeMatch(match, logOf(...first, chaseStart[0], [1, undo('e9')]))).toThrow(/Undo the second innings/);
    const state = computeMatch(match, logOf(...first, chaseStart[0], [2, undo('e10')], [1, undo('e9')]));
    expect(state).toMatchObject({ status: 'LIVE', innings: [{ legalBalls: 5 }] });
  });

  it('refuses the second innings while the first is being played', () => {
    expect(() => computeMatch(match, logOf(...first.slice(0, 5), chaseStart[0]))).toThrow(/second innings/);
  });
});

describe('extendMatch', () => {
  it('names the entry that was refused, even if a later one would undo it', () => {
    const log = logOf(...first.slice(0, 3));
    const added = [
      { id: 'out', seq: 4, innings: 1, event: wicket('BOWLED') },
      { id: 'bad', seq: 5, innings: 1, event: ball(1) },
      { id: 'undo', seq: 6, innings: 1, event: { type: 'EVENTS_VOIDED', targetIds: ['bad'] } },
    ];
    let error;
    try { extendMatch(match, log, added); } catch (caught) { error = caught; }
    expect(error).toMatchObject({ code: 'BATTER_NEEDED', entryId: 'bad' });
    expect(log).toHaveLength(3);
  });
});
