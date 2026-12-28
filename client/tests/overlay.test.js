import { EVENT, REVISION } from '@cricket/shared';
import { expect, it } from 'vitest';
import { buildScorecard } from '../src/features/matches/scorecard.js';
import { momentsBetween, winBetween } from '../src/features/overlay/moments.js';

const side = (letter) => [1, 2, 3].map((number) => ({ id: `${letter}${number}`, name: `${letter}${number}` }));
const rules = {
  oversPerInnings: 5, ballsPerOver: 6, playersPerSide: 3, maxOversPerBowler: null, wideRuns: 1, noBallRuns: 1, freeHitOnNoBall: false, rebowlWides: true,
  lastManStands: false, wicketPenaltyRuns: 0, wallZones: [{ id: 'net', label: 'Net', runs: 4 }, { id: 'side', label: 'Side', runs: 2 }],
};
const match = { rules, toss: { winner: 'home', decision: 'BAT' }, sides: { home: side('h'), away: side('w') } };
const start = [{ type: EVENT.BATTER_IN, playerId: 'h1' }, { type: EVENT.BATTER_IN, playerId: 'h2' }, { type: EVENT.BOWLER_CHANGED, playerId: 'w1' }];
const ball = (runs = 0, extra = {}) => ({ type: EVENT.DELIVERY, runs, ...extra });
const six = ball(6, { boundary: true });
const partsOf = (...events) => buildScorecard(match, events.map((event, index) => ({ id: `e${index}`, seq: index + 1, innings: 1, event })));
const moments = (before, added) => momentsBetween(partsOf(...start, ...before), partsOf(...start, ...before, ...added), rules);
const titles = (...args) => moments(...args).map(({ title }) => title);

it('celebrates fours, sixes and wickets, once', () => {
  expect(moments([], [ball(4, { boundary: true })])).toMatchObject([{ type: 'four', side: 'home', name: 'h1', detail: '4 off 1 ball' }]);
  expect(titles([six], [six])).toEqual(['Six']);
  expect(moments([six], [ball(0, { wicket: { kind: 'BOWLED' } })])).toMatchObject([{ type: 'wicket', how: 'BOWLED', name: 'h1', detail: '6 (2), b w1' }]);
  expect(titles([six], [{ type: EVENT.STRIKE_SWAPPED }])).toEqual([]);
});

it('counts a wall worth four, but not runs that were run or byes', () => {
  expect(titles([], [ball(0, { wallZoneId: 'net' })])).toEqual(['Four']);
  expect(titles([], [ball(0, { wallZoneId: 'side' })])).toEqual([]);
  expect(titles([], [ball(4)])).toEqual([]);
});

it('includes a wicket that falls without a ball', () => {
  expect(moments([ball()], [{ type: EVENT.NON_STRIKER_RUN_OUT }])).toMatchObject([{ type: 'wicket', name: 'h2' }]);
});

it('adds a fifty after the shot that brought it up', () => {
  const nearly = [six, six, six, six, six, six, { type: EVENT.BOWLER_CHANGED, playerId: 'w2' }, { type: EVENT.STRIKE_SWAPPED }, six, six];
  expect(moments(nearly, [six])).toMatchObject([{ title: 'Six' }, { type: 'milestone', title: 'Fifty', name: 'h1', countTo: 54, detail: 'off 9 balls' }]);
});

it('stops when something is undone or corrected, and skips old news', () => {
  const undo = { type: REVISION.EVENTS_VOIDED, targetIds: ['e4'] };
  const fix = { type: REVISION.EVENTS_REPLACED, targetIds: ['e3'], replacements: [ball(4, { boundary: true })] };
  expect(moments([ball(), six], [undo])).toBeNull();
  expect(moments([ball(), six], [fix])).toBeNull();
  expect(titles([], [six, six, six, six])).toEqual([]);
  expect(momentsBetween(null, null, rules)).toEqual([]);
});

it('celebrates a win once, and never a match without a winner', () => {
  const teams = { home: { name: 'Tigers', shortName: 'T' }, away: { name: 'Owls', shortName: 'O' } };
  const won = { ...teams, result: { winner: 'away', by: 'WICKETS', margin: 3 } };
  expect(winBetween(null, won)).toMatchObject([{ type: 'win', side: 'away', name: 'Owls' }]);
  expect(winBetween(won.result, won)).toEqual([]);
  expect(winBetween(null, { ...teams, result: null })).toEqual([]);
  expect(winBetween(null, { ...teams, result: { winner: null } })).toEqual([]);
});
