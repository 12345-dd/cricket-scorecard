import { describe, expect, it } from 'vitest';
import {
  DEFAULT_POINTS, describeRules, parseSquad, RULES_PRESETS, suggestShortName, teamRegistrationSchema,
  tournamentSchema,
} from '@cricket/shared';

describe('parseSquad', () => {
  it('reads a list pasted from a chat', () => {
    const text = '1. Rohan Kulkarni\r\n2) Asha   Rao\n - Imran\n• Dev\n\n   \n4: Zoya\nR. Ashwin\n';
    expect(parseSquad(text)).toEqual(['Rohan Kulkarni', 'Asha Rao', 'Imran', 'Dev', 'Zoya', 'R. Ashwin']);
  });
});

describe('suggestShortName', () => {
  it.each([
    ['Pune Panthers', 'PP'], ['Royal Turf Kings XI', 'RTKX'], ['Strikers', 'STR'], ['  ', ''],
  ])('%j becomes %j', (name, short) => expect(suggestShortName(name)).toBe(short));
});

describe('describeRules', () => {
  it('explains standard rules', () => {
    expect(describeRules(RULES_PRESETS.ICC_T20)).toEqual([
      '11 players a side',
      '20 overs an innings, 6 balls an over',
      'Each bowler can bowl 4 overs',
      'Wide: 1 run, bowled again',
      'No-ball: 1 run, bowled again, then a free hit',
    ]);
  });

  it('explains local rules', () => {
    const rules = {
      ...RULES_PRESETS.BOX_CRICKET, rebowlWides: false, maxOversPerBowler: null, wicketPenaltyRuns: 5,
      wallZones: [{ id: 'a', label: 'Side wall', runs: 1 }],
    };
    expect(describeRules(rules)).toEqual(expect.arrayContaining([
      'No limit on overs per bowler', 'Wide: 1 run, counts as a ball', 'No-ball: 1 run, bowled again',
      'Each wicket takes 5 runs off the total', 'Side wall: 1 run',
    ]));
  });
});

describe('schemas', () => {
  const base = { name: 'Sunday League', rules: RULES_PRESETS.BOX_CRICKET, points: DEFAULT_POINTS };

  it('checks tournaments', () => {
    expect(tournamentSchema.parse(base)).toMatchObject({ venue: '', startsOn: null });
    expect(tournamentSchema.safeParse({ ...base, startsOn: '2027-02-30' }).success).toBe(false);
    expect(tournamentSchema.safeParse({ ...base, points: { win: 1, shared: 1, loss: 0 } }).success).toBe(false);
  });

  it('rejects a squad with the same name twice', () => {
    const team = { name: 'Panthers', shortName: 'pan', players: ['Asha Rao', 'asha  rao'] };
    const result = teamRegistrationSchema.safeParse(team);
    expect(result.error.issues[0].message).toMatch(/listed twice/);
  });
});
