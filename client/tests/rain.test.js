import { computeMatch, EVENT, INNINGS_END, NO_RESULT } from '@cricket/shared';
import { describe, expect, it } from 'vitest';
import { buildCommentary } from '../src/features/live/commentary.js';
import { resultText } from '../src/features/matches/score.js';
import { buildScorecard } from '../src/features/matches/scorecard.js';

const side = (letter) => [1, 2, 3].map((number) => ({ id: `${letter}${number}`, name: `${letter}${number}` }));
const rules = {
  oversPerInnings: 2, ballsPerOver: 6, playersPerSide: 3, maxOversPerBowler: 1, wideRuns: 1, noBallRuns: 1, freeHitOnNoBall: false, rebowlWides: true,
  lastManStands: false, wicketPenaltyRuns: 0, wallZones: [],
};
const base = {
  home: { name: 'Hill Stars', shortName: 'HS' }, away: { name: 'West Side', shortName: 'WS' }, rules,
  toss: { winner: 'home', decision: 'BAT' }, sides: { home: side('h'), away: side('w') },
};
const over = (player, ...runs) => [{ type: EVENT.BOWLER_CHANGED, playerId: player }, ...runs.map((run) => ({ type: EVENT.DELIVERY, runs: run }))];
const bat = (playerId) => ({ type: EVENT.BATTER_IN, playerId });
const first = [bat('h1'), bat('h2'), ...over('w1', 6, 0, 0, 0, 0, 0), ...over('w2', 6, 0, 0, 0, 0, 0)];

it('tells the rain, the new target and the result ball by ball', () => {
  const second = [bat('w1'), bat('w2'), ...over('h1', 2, 0), { type: EVENT.OVERS_REVISED, overs: 1 }, { type: EVENT.DELIVERY, runs: 0 }, { type: EVENT.INNINGS_CLOSED, reason: INNINGS_END.STOPPED }];
  const log = [...first.map((event) => [1, event]), ...second.map((event) => [2, event])].map(([innings, event], index) => ({ id: `e${index}`, seq: index + 1, innings, event }));
  const { innings, result } = computeMatch({ rules, toss: base.toss, sides: { home: ['h1', 'h2', 'h3'], away: ['w1', 'w2', 'w3'] } }, log);
  const match = { ...base, score: innings, result };
  const notes = buildCommentary(match, buildScorecard(match, log)).toReversed().map(({ title, text }) => `${title}: ${text}`);
  const target = innings[1].revisions[0].target;
  expect(notes).toContain('HS finish on 12/0 (2.0): Overs finished. West Side need 13 to win');
  const cut = notes.indexOf(`Cut to 1 over: New target ${target}`);
  expect(cut).toBeGreaterThan(notes.indexOf('West Side are batting: They need 13 to win'));
  expect(notes[cut - 1]).toBe('h1 to w1: No run');
  expect(notes.at(-2)).toBe('WS finish on 2/0 (0.3): Play stopped early');
  expect(notes.at(-1)).toMatch(/\(DLS\)/);
});

describe('resultText', () => {
  const won = { type: 'WIN', winner: 'home', margin: { runs: 5 } };
  it('says how the target was set', () => {
    expect(resultText({ ...won, method: 'DLS' }, base)).toBe('Hill Stars won by 5 runs (DLS)');
    expect(resultText({ ...won, method: 'AGREED' }, base, { short: true })).toBe('HS won by 5 runs (revised)');
    expect(resultText({ type: 'TIE', winner: null, margin: null, method: 'DLS' }, base)).toBe('Match tied (DLS)');
    expect(resultText(won, base)).toBe('Hill Stars won by 5 runs');
  });

  it('calls a match with no result abandoned', () => {
    expect(resultText(NO_RESULT, base)).toBe('Match abandoned, no result');
    expect(resultText(NO_RESULT, base, { short: true })).toBe('Abandoned');
  });
});
