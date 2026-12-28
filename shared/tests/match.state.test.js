import { describe, expect, it } from 'vitest';
import { computeMatch, extendMatch, RULES_PRESETS, sideBattingFirst, takeOver } from '@cricket/shared';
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

describe('super over', () => {
  // Level on 4. The side that chased (home) bats first in the super over.
  const tied = [...first, ...chaseStart, ...inInnings(2, four, ...dots(5))];
  const superFirst = inInnings(3, batter('h1'), batter('h2'), bowler('a1'), six, ...dots(5));
  const superChase = (...balls) => inInnings(4, batter('a1'), batter('a2'), bowler('h1'), ...balls);
  const play = (...items) => computeMatch(match, logOf(...tied, ...items));

  it('is offered after a tie, and only then', () => {
    expect(play()).toMatchObject({ status: 'COMPLETED', result: { type: 'TIE' }, nextSuperOver: { side: 'home', superOver: 1 } });
    expect(play().innings).toHaveLength(2);
    expect(computeMatch(match, logOf(...first)).nextSuperOver).toBeNull();
  });

  it('reopens the match, then names the winner', () => {
    expect(play(superFirst[0])).toMatchObject({ status: 'LIVE', result: null, nextSuperOver: null });
    expect(play(...superFirst).innings[3]).toMatchObject({ side: 'away', target: 7, superOver: 1 });
    expect(play(...superFirst, ...superChase(six, ball(1)))).toMatchObject({ status: 'COMPLETED', result: { type: 'WIN', winner: 'away', superOver: 1 } });
    expect(play(...superFirst, ...superChase(...dots(6))).result).toMatchObject({ type: 'WIN', winner: 'home', superOver: 1 });
  });

  it('ends after two wickets', () => {
    const big = { ...match, rules: { ...match.rules, playersPerSide: 5, lastManStands: true }, sides: { home: ids('h', 5), away: ids('a', 5) } };
    const log = logOf(...tied, ...inInnings(3, batter('h1'), batter('h2'), bowler('a1'), wicket('BOWLED'), batter('h3'), wicket('BOWLED')));
    expect(computeMatch(big, log).innings[2]).toMatchObject({ endReason: 'ALL_OUT', wickets: 2 });
  });

  it('can be played again when it is tied too, with the other side first', () => {
    const again = play(...superFirst, ...superChase(six, ...dots(5)));
    expect(again).toMatchObject({ result: { type: 'TIE', superOver: 1 }, nextSuperOver: { side: 'away', superOver: 2 } });
  });

  it('leaves the match tied when it is given up', () => {
    const state = play(superFirst[0], [3, { type: 'INNINGS_CLOSED', reason: 'ABANDONED' }]);
    expect(state).toMatchObject({ status: 'COMPLETED', result: { type: 'TIE' }, nextSuperOver: null });
  });

  it('protects the innings before it', () => {
    const undoLast = { type: 'EVENTS_VOIDED', targetIds: ['e18'] };
    expect(() => play(superFirst[0], [2, undoLast])).toThrow(/Undo the super over/);
    expect(() => computeMatch(match, logOf(...first, superFirst[0]))).toThrow(/Undo the super over/);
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

describe('takeOver', () => {
  // Every entry must be legal in turn, and the match must end up the same.
  const check = (theirs, mine) => {
    const added = takeOver(theirs, mine).map((entry, i) => ({ ...entry, id: `n${i}`, seq: theirs.length + i + 1 }));
    const strip = (state) => JSON.parse(JSON.stringify(state, (key, value) => (key === 'id' ? undefined : value)));
    expect(strip(extendMatch(match, theirs, added))).toEqual(strip(computeMatch(match, mine)));
    return added;
  };
  const apart = (log, name) => log.map((entry, i) => (i < 5 ? entry : { ...entry, id: `${name}${i}` }));

  it('replaces only what differs', () => {
    const theirs = apart(logOf(...first.slice(0, 6)), 't');
    const mine = apart(logOf(...first.slice(0, 5), [1, six], [1, ball(1)]), 'm');
    expect(check(theirs, mine).map(({ event }) => event.type)).toEqual(['EVENTS_VOIDED', 'DELIVERY', 'DELIVERY']);
    expect(check(theirs, theirs)).toEqual([]);
  });

  it('works across innings, corrections and undos', () => {
    const mine = apart(logOf(...first, ...chaseStart, [2, four]), 'm');
    const undo = { id: 'u', seq: 7, innings: 1, event: { type: 'EVENTS_VOIDED', targetIds: ['e4'] } };
    const fixed = { id: 'f', seq: 14, innings: 1, event: { type: 'EVENTS_REPLACED', targetIds: ['e4'], replacements: [ball(2)] } };
    const theirs = apart(logOf(...first, ...chaseStart, [2, six]), 't');
    check(theirs, mine);
    check(mine, [...mine, fixed]);
    check([...mine, fixed], mine);
    check([...logOf(...first.slice(0, 4)), { ...undo, seq: 5 }], mine);
    check(mine, logOf(...first.slice(0, 4)));
    check(mine, []);
    const level = apart(logOf(...first, ...chaseStart, ...inInnings(2, four, ...dots(5)), ...inInnings(3, batter('h1'), batter('h2'))), 's');
    check(level, mine);
    check(mine, level);
  });

  it('takes off long spells in pieces the server accepts', () => {
    const wides = Array.from({ length: 45 }, () => [1, { type: 'DELIVERY', kind: 'WIDE', runs: 0 }]);
    const added = check(logOf(...first.slice(0, 3), ...wides), logOf(...first.slice(0, 3)));
    expect(added.map(({ event }) => event.targetIds.length)).toEqual([20, 20, 5]);
  });
});
