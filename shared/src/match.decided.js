import { MAX_SUPER_OVERS } from './match.state.js';

// For a match that must have a winner: 'home', 'away', or null while it is still open.
// A tie waits for a super over. If that is stopped, or nothing can split them, the team placed higher goes through.
export function whoGoesThrough(result, higher) {
  if (!result) return null;
  if (result.winner) return result.winner;
  const canPlayOn = result.type === 'TIE' && !result.givenUp && (result.superOver ?? 0) < MAX_SUPER_OVERS;
  return canPlayOn ? null : higher;
}
