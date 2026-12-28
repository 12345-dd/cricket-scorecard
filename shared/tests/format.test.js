import { describe, expect, it } from 'vitest';
import {
  bracketFor, DEFAULT_FORMAT, formatLines, formatPlan, formatSchema, missingLeagueMatches, pairKey, placeText, resolveBracket, ruleBoard, RULES_PRESETS, DEFAULT_POINTS, stageLabel, whoGoesThrough,
} from '@cricket/shared';

const teams = (count) => Array.from({ length: count }, (_, i) => `t${i + 1}`);
const league = (changes) => ({ ...DEFAULT_FORMAT, ...changes });
const knockout = league({ type: 'KNOCKOUT' });
const playoffs = (kind) => league({ type: 'LEAGUE_PLAYOFFS', playoffs: kind });
const tally = (ids, matches) => ids.map((id) => matches.filter(({ homeId, awayId }) => [homeId, awayId].includes(id)).length);

describe('league matches', () => {
  it.each([2, 3, 6, 9])('are played by every pair as often as asked, with %i teams', (count) => {
    for (const meetings of [1, 2, 3]) {
      const matches = missingLeagueMatches(league({ meetings }), teams(count));
      expect(matches).toHaveLength((meetings * count * (count - 1)) / 2);
      expect(new Set(matches.map(({ key }) => key)).size).toBe(matches.length);
    }
  });

  it('swap home and away the second time, and keep the old key the first time', () => {
    const [first, second] = missingLeagueMatches(league({ meetings: 2 }), teams(2));
    expect(first).toEqual({ homeId: 't1', awayId: 't2', key: pairKey('t1', 't2') });
    expect(second).toEqual({ homeId: 't2', awayId: 't1', key: 't1:t2#2' });
  });

  it.each([[6, 9], [6, 10], [7, 9], [5, 3], [8, 20]])('are shared out evenly: %i teams, %i matches', (count, leagueMatches) => {
    const matches = missingLeagueMatches(league({ leagueMatches }), teams(count));
    expect(matches).toHaveLength(leagueMatches);
    const played = tally(teams(count), matches);
    expect(Math.max(...played) - Math.min(...played)).toBeLessThanOrEqual(1);
  });

  it('are added for late teams, up to the limit', () => {
    const format = league({ leagueMatches: 8 });
    const first = missingLeagueMatches(league({ leagueMatches: 5 }), teams(4));
    const more = missingLeagueMatches(format, teams(6), first.map(({ key }) => key));
    expect(more).toHaveLength(3);
    expect(Math.min(...tally(teams(6), [...first, ...more]))).toBeGreaterThan(0);
    expect(missingLeagueMatches(format, teams(6), [...first, ...more].map(({ key }) => key))).toEqual([]);
  });

  it('must give every team a match', () => {
    expect(formatSchema.safeParse(league({ teams: 7, leagueMatches: 3 })).success).toBe(false);
    expect(formatSchema.safeParse(league({ teams: 7, leagueMatches: 4 })).success).toBe(true);
  });
});

describe('the bracket', () => {
  const keys = (format, count) => bracketFor(format, count).map(({ key }) => key);

  it('follows the playoffs chosen, and is only a final with few teams', () => {
    expect(keys(DEFAULT_FORMAT, 6)).toEqual([]);
    expect(keys(playoffs('FINAL'), 6)).toEqual(['FINAL']);
    expect(keys(playoffs('SEMIS'), 6)).toEqual(['SF1', 'SF2', 'FINAL']);
    expect(keys(playoffs('QUALIFIERS'), 4)).toEqual(['Q1', 'ELIM', 'Q2', 'FINAL']);
    expect(keys(playoffs('SEMIS'), 3)).toEqual(['FINAL']);
  });

  it.each([2, 3, 4, 5, 6, 7, 8, 12, 16, 17, 32])('knocks out all but one of %i teams', (count) => {
    const nodes = bracketFor(knockout, count);
    expect(nodes).toHaveLength(count - 1);
    expect(nodes.at(-1).key).toBe('FINAL');
    const places = nodes.flatMap(({ home, away }) => [home.seed, away.seed]).filter(Boolean);
    expect(places.sort((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i + 1));

    // The home side wins every match.
    const matches = new Map();
    let resolved;
    for (const { key } of nodes) {
      const { homeId, awayId } = resolveBracket(nodes, teams(count), matches).find((item) => item.key === key);
      expect([homeId, awayId].every(Boolean)).toBe(true);
      matches.set(key, { homeId, awayId, started: true, winnerId: homeId });
      resolved = resolveBracket(nodes, teams(count), matches);
    }
    expect(resolved.at(-1).winnerId).toBe('t1');
  });

  it('gives the top two a second chance in the qualifiers', () => {
    const nodes = bracketFor(playoffs('QUALIFIERS'), 5);
    const matches = new Map([
      ['Q1', { homeId: 't1', awayId: 't2', started: true, winnerId: 't2' }],
      ['ELIM', { homeId: 't3', awayId: 't4', started: true, winnerId: 't3' }],
    ]);
    const [, , q2, final] = resolveBracket(nodes, teams(5), matches);
    expect([q2.homeId, q2.awayId, final.homeId, final.awayId]).toEqual(['t1', 't3', 't2', null]);
  });

  it('keeps the teams of a match that has begun', () => {
    const nodes = bracketFor(playoffs('FINAL'), 4);
    const started = new Map([['FINAL', { homeId: 't3', awayId: 't2', started: true, winnerId: null }]]);
    expect(resolveBracket(nodes, teams(4), started)[0]).toMatchObject({ homeId: 't3', awayId: 't2', winnerId: null });
    expect(resolveBracket(nodes, null, new Map())[0]).toMatchObject({ homeId: null, awayId: null });
  });

  it('has a name for every match', () => {
    expect(['FINAL', 'SF2', 'QF3', 'Q1', 'ELIM', 'R16-3'].map(stageLabel)).toEqual(['Final', 'Semi-final 2', 'Quarter-final 3', 'Qualifier 1', 'Eliminator', 'Round of 16, match 3']);
    expect([{ seed: 2 }, { winnerOf: 'SF1' }, { loserOf: 'Q1' }].map(placeText)).toEqual(['2nd in the table', 'Winner of Semi-final 1', 'Loser of Qualifier 1']);
  });
});

it('waits for a super over after a tie, then sends the team placed higher through', () => {
  const tie = { type: 'TIE', winner: null };
  expect(whoGoesThrough(null, 'home')).toBeNull();
  expect(whoGoesThrough({ type: 'WIN', winner: 'away' }, 'home')).toBe('away');
  expect(whoGoesThrough(tie, 'home')).toBeNull();
  expect(whoGoesThrough({ ...tie, superOver: 1 }, 'home')).toBeNull();
  expect(whoGoesThrough({ ...tie, superOver: 1, givenUp: true }, 'home')).toBe('home');
  expect(whoGoesThrough({ ...tie, superOver: 5 }, 'away')).toBe('away');
  expect(whoGoesThrough({ type: 'NO_RESULT', winner: null }, 'home')).toBe('home');
});

it('counts the matches and explains the format', () => {
  expect(formatPlan(playoffs('SEMIS'), 6)).toEqual({ league: 15, playoffs: 3, total: 18, perTeam: [5, 5] });
  expect(formatPlan(league({ leagueMatches: 7 }), 5)).toMatchObject({ total: 7, perTeam: [2, 3] });
  expect(formatPlan(knockout, 8)).toMatchObject({ league: 0, total: 7 });
  expect(formatLines(league({ meetings: 2 }), 4)[0].text).toBe('Every team plays the others twice. 12 matches, 6 each');
  expect(formatLines(playoffs('QUALIFIERS'), 6).map(({ key }) => key)).toEqual(['league', 'q1', 'elim', 'q2', 'final', 'tie']);
  expect(formatLines(knockout, 5)[0].text).toBe('5 teams, drawn at random. 4 matches in all');
});

it('puts every rule on the board, and points only when there is a table', () => {
  const setup = { rules: RULES_PRESETS.BOX_CRICKET, points: DEFAULT_POINTS, format: DEFAULT_FORMAT };
  expect(ruleBoard(setup).map(({ key }) => key)).toEqual(['match', 'extras', 'points']);
  expect(ruleBoard({ ...setup, format: knockout }).map(({ key }) => key)).toEqual(['match', 'extras']);
  const items = ruleBoard({ ...setup, rules: { ...setup.rules, wicketPenaltyRuns: 5 } }).flatMap((section) => section.items);
  expect(items.find(({ key }) => key === 'wicket').value).toBe('−5');
  expect(new Set(items.map(({ key }) => key)).size).toBe(items.length);
});
