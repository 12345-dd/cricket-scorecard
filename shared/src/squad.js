export const MAX_SQUAD = 25;

export const TEAM_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

export const PLAYER_ROLE = Object.freeze({
  BATTER: 'BATTER',
  BOWLER: 'BOWLER',
  ALL_ROUNDER: 'ALL_ROUNDER',
  KEEPER: 'KEEPER',
});

// Names that differ only by case or spacing are treated as the same.
export const nameKey = (name) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

// Reads a pasted list, one player per line, dropping numbering such as "1." "2)" or "-".
export const parseSquad = (text) =>
  text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+\s*[.):-]|[-*•])?\s*/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

export function suggestShortName(teamName) {
  const words = teamName.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const letters = words.length > 1 ? words.map((word) => [...word][0]) : [...(words[0] ?? '')];
  return letters.slice(0, words.length > 1 ? 4 : 3).join('').toUpperCase();
}
