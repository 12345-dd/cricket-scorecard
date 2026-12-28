import { addLines, BOARDS, computeMatch, matchLines, rankPlayers } from '@cricket/shared';
import { describe, expect, it } from 'vitest';
import { ball, batter, bowler, dots, four, retire, six, wicket, wide } from './helpers.js';

const sides = { home: ['h1', 'h2', 'h3', 'h4'], away: ['a1', 'a2', 'a3', 'a4'] };
const rules = {
  oversPerInnings: 2, ballsPerOver: 6, playersPerSide: 4, maxOversPerBowler: 1, wideRuns: 1, noBallRuns: 1, freeHitOnNoBall: false, rebowlWides: true,
  lastManStands: false, wicketPenaltyRuns: 0, wallZones: [],
};
function play(...innings) {
  let seq = 0;
  const log = innings.flatMap((events, index) => events.map((event) => ({ id: `e${(seq += 1)}`, seq, innings: index + 1, event })));
  return computeMatch({ rules, toss: { winner: 'home', decision: 'BAT' }, sides }, log);
}
const first = [
  batter('h1'), batter('h2'), bowler('a1'), four, six, wicket('CAUGHT', { fielderId: 'a2' }), batter('h3'), wide(), ...dots(2),
  { type: 'NON_STRIKER_RUN_OUT' }, batter('h4'), ball(1), bowler('a2'), wicket('BOWLED'),
];
const second = [batter('a1'), batter('a2'), bowler('h1'), ball(1), retire('a2', false), batter('a3'), ...dots(5), bowler('h2'), six, six];
const lines = matchLines(sides, play(first, second).innings);

describe('a match line', () => {
  it('has batting, bowling and fielding', () => {
    expect(lines.get('h1')).toMatchObject({ batting: { runs: 10, balls: 3, fours: 1, sixes: 1, isOut: true }, bowling: { balls: 6, runs: 1, wickets: 0 }, impact: 10 });
    expect(lines.get('a1')).toMatchObject({ bowling: { balls: 6, runs: 12, wickets: 1 }, runOuts: 1 });
    expect(lines.get('a2')).toMatchObject({ catches: 1, bowling: { wickets: 1 }, batting: { isOut: false } });
    expect(lines.get('a2').impact).toBe(30);
  });

  it('counts being in the side, even without batting or bowling', () => {
    expect(lines.get('a4')).toEqual({ batting: null, bowling: null, catches: 0, stumpings: 0, runOuts: 0, impact: 0 });
    expect(lines.size).toBe(8);
  });

  it('leaves super overs out', () => {
    const level = [batter('h1'), batter('h2'), bowler('a1'), four, ...dots(5), bowler('a2'), ...dots(6)];
    const chase = [batter('a1'), batter('a2'), bowler('h1'), four, ...dots(5), bowler('h2'), ...dots(6)];
    const { innings } = play(level, chase, [batter('a1'), batter('a2'), bowler('h1'), six, six]);
    expect(innings).toHaveLength(3);
    expect(matchLines(sides, innings).get('a1').batting.runs).toBe(4);
  });
});

const batting = (runs, balls, isOut = true) => ({ runs, balls, fours: 0, sixes: 0, isOut });
const bowling = (wickets, runs, balls = 6, ballsPerOver = 6) => ({ wickets, runs, balls, ballsPerOver, maidens: 0 });
const line = (bat, bowl = null, more = {}) => ({ batting: bat, bowling: bowl, catches: 0, stumpings: 0, runOuts: 0, impact: 0, ...more });

describe('totals', () => {
  it('add up batting', () => {
    const { matches, batting: total } = addLines([line(batting(60, 40)), line(batting(60, 30, false)), line(batting(120, 50)), line(null)]);
    expect(matches).toBe(4);
    expect(total).toMatchObject({ innings: 3, notOuts: 1, runs: 240, average: 120, strikeRate: 200, fifties: 2, hundreds: 1, highest: { runs: 120 } });
    expect(addLines([line(batting(9, 9)), line(batting(9, 12, false))]).batting.highest.isOut).toBe(false);
  });

  it('have no average without getting out, or anything without playing', () => {
    expect(addLines([line(batting(5, 5, false))]).batting.average).toBeNull();
    expect(addLines([])).toMatchObject({ matches: 0, batting: { highest: null, strikeRate: null }, bowling: { best: null, economy: null, oversText: '0.0' } });
  });

  it('add up bowling, also with overs of different lengths', () => {
    const { bowling: total } = addLines([line(null, bowling(2, 12, 9)), line(null, bowling(2, 8, 6))]);
    expect(total).toMatchObject({ wickets: 4, runs: 20, oversText: '2.3', economy: 8, average: 5, best: { wickets: 2, runs: 8 } });
    const mixed = addLines([line(null, bowling(0, 6, 6, 6)), line(null, bowling(0, 10, 8, 8))]).bowling;
    expect(mixed).toMatchObject({ oversText: null, balls: 14, economy: 8 });
  });
});

describe('leaderboards', () => {
  const player = (id, ...own) => ({ id, stats: addLines(own) });
  const ids = (players, key) => rankPlayers(players, key).rows.map(({ id }) => id);

  it('put the best first and leave out those with nothing', () => {
    const players = [player('a', line(batting(10, 10))), player('b', line(batting(30, 20))), player('c', line(batting(0, 4)))];
    expect(rankPlayers(players, 'runs').rows).toMatchObject([{ id: 'b', value: 30, share: 1 }, { id: 'a', value: 10, share: 1 / 3 }]);
    for (const { key } of BOARDS) expect(rankPlayers([], key).rows).toEqual([]);
  });

  it('settle equal values', () => {
    expect(ids([player('a', line(batting(30, 25))), player('b', line(batting(30, 20)))], 'runs')).toEqual(['b', 'a']);
    expect(ids([player('a', line(batting(30, 9))), player('b', line(batting(30, 20, false)))], 'highest')).toEqual(['b', 'a']);
    expect(ids([player('a', line(null, bowling(3, 20))), player('b', line(null, bowling(3, 9)))], 'bestBowling')).toEqual(['b', 'a']);
  });

  it('need enough balls for a rate, and put the lowest economy first', () => {
    const players = [player('one ball', line(batting(6, 1))), player('real', line(batting(60, 40))), player('enough', line(batting(20, 10)))];
    expect(rankPlayers(players, 'strikeRate')).toMatchObject({ fewestBalls: 10, rows: [{ id: 'enough' }, { id: 'real' }] });
    const bowlers = [player('a', line(null, bowling(0, 12))), player('b', line(null, bowling(0, 0))), player('c', line(null, bowling(0, 6)))];
    expect(rankPlayers(bowlers, 'economy').rows).toMatchObject([{ id: 'b', share: 1 }, { id: 'c', share: 0 }, { id: 'a', share: 0 }]);
  });
});
