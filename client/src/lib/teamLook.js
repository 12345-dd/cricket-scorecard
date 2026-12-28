// Each team keeps the same colour and pattern everywhere. Both come from its id, so nothing is stored.
export const TEAM_COLOURS = 8;
const PATTERNS = ['sash', 'halves', 'hoops', 'chevron'];

// FNV-1a, with a final mix. Teams made together have nearly equal ids, and still get different colours.
function hash(id) {
  let value = 0x811c9dc5;
  for (const char of String(id)) value = Math.imul(value ^ char.codePointAt(0), 0x01000193);
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  return (value ^ (value >>> 13)) >>> 0;
}

// opponent: the other team in the match. If both would look alike, this one changes.
export function teamLook(team, opponent) {
  const own = hash(team.id);
  let colour = own % TEAM_COLOURS;
  if (opponent && hash(opponent.id) % TEAM_COLOURS === colour) colour = (colour + 3) % TEAM_COLOURS;
  return { colour: `var(--team-${colour + 1})`, deep: `var(--team-${colour + 1}-deep)`, pattern: PATTERNS[Math.floor(own / TEAM_COLOURS) % PATTERNS.length] };
}
