import { MAX_SQUAD, parseSquad } from '@cricket/shared';

let nextId = 0;
const newRow = (details) => ({ id: (nextId += 1), name: '', role: null, isCaptain: false, ...details });

export const isFilled = ({ name }) => name.trim() !== '';
export const emptyRows = (count) => Array.from({ length: count }, () => newRow());
export const addRow = (rows) => (rows.length < MAX_SQUAD ? [...rows, newRow()] : rows);

// One captain: choosing another takes it from the first.
export const updateRow = (rows, id, changes) =>
  rows.map((row) => {
    if (row.id === id) return { ...row, ...changes };
    return changes.isCaptain ? { ...row, isCaptain: false } : row;
  });

// Puts a pasted list into the empty rows from this one on, adding rows if there are not enough.
export function pasteNames(rows, id, text) {
  const names = parseSquad(text);
  const start = rows.findIndex((row) => row.id === id);
  const filled = rows.map((row, index) => (index === start || (index > start && !isFilled(row)) ? { ...row, name: names.shift() ?? row.name } : row));
  return [...filled, ...names.map((name) => newRow({ name }))].slice(0, Math.max(MAX_SQUAD, rows.length));
}

// The row of the person adding the team, first in the list. Their name comes from their account.
// leads: they are the captain unless someone else is.
export function withMe(rows, name, { leads }) {
  const spare = rows.findLast((row) => !isFilled(row));
  return [newRow({ name, isMe: true, isCaptain: leads && !rows.some((row) => row.isCaptain) }), ...rows.filter((row) => row !== spare)];
}
export const withoutMe = (rows) => rows.map((row) => (row.isMe ? newRow() : row));

export const findMe = (rows) => rows.find((row) => row.isMe);

export const toPlayers = (rows) =>
  rows.filter((row) => isFilled(row) && !row.isMe).map(({ name, role, isCaptain }) => ({ name, role, isCaptain }));
