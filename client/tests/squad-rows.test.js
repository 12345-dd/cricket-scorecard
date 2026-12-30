import { expect, it } from 'vitest';
import { newTeamSchema } from '@cricket/shared';
import { emptyRows, pasteNames, toPlayers, updateRow, withMe, withoutMe } from '../src/features/teams/squadRows.js';

const names = (rows) => rows.map((row) => row.name);

it('starts with an empty row for each player and sends only the filled ones', () => {
  let rows = emptyRows(6);
  expect(new Set(rows.map((row) => row.id)).size).toBe(6);
  rows = updateRow(rows, rows[2].id, { name: 'Asha', role: 'BOWLER' });
  const team = newTeamSchema.parse({ name: 'Owls', shortName: 'OWL', players: toPlayers(rows) });
  expect(team.players).toEqual([{ name: 'Asha', role: 'BOWLER', isCaptain: false }]);
});

it('has one captain at a time', () => {
  let rows = emptyRows(3);
  for (const { id } of rows) rows = updateRow(rows, id, { isCaptain: true });
  expect(rows.map((row) => row.isCaptain)).toEqual([false, false, true]);
  expect(updateRow(rows, rows[2].id, { isCaptain: false }).some((row) => row.isCaptain)).toBe(false);
});

it('puts a pasted list into empty rows, keeping names already typed', () => {
  let rows = emptyRows(4);
  rows = updateRow(rows, rows[2].id, { name: 'Dev' });
  expect(names(pasteNames(rows, rows[1].id, '1. Asha\n2. Bela\n3. Chitra'))).toEqual(['', 'Asha', 'Dev', 'Bela', 'Chitra']);
  expect(pasteNames(rows, rows[0].id, Array.from({ length: 40 }, (_, i) => `P${i}`).join('\n'))).toHaveLength(25);
});

it('adds the person entering the team in place of an empty row, as captain', () => {
  const rows = withMe(emptyRows(6), 'Cara', { leads: true });
  expect(rows).toHaveLength(6);
  expect(rows[0]).toMatchObject({ name: 'Cara', isMe: true, isCaptain: true });
  expect(withMe(emptyRows(6), 'Cara', { leads: false })[0].isCaptain).toBe(false);
  expect(toPlayers(rows)).toEqual([]);
  expect(names(withoutMe(rows))).toEqual(['', '', '', '', '', '']);
});
