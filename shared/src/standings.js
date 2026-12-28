import { pointsForResult } from './match.result.js';
import { computeNetRunRate } from './nrr.js';

export const FORM = Object.freeze({ WON: 'W', LOST: 'L', TIED: 'T', NO_RESULT: 'N' });

function outcomeFor(side, { type, winner }) {
  if (type === 'NO_RESULT') return FORM.NO_RESULT;
  if (type === 'TIE') return FORM.TIED;
  return winner === side ? FORM.WON : FORM.LOST;
}

// The points table, best team first. Level on points: net run rate decides, then wins.
// matches: finished ones, oldest first (innings is empty if nobody batted): [{ homeId, awayId, result, innings }], with result and innings from computeMatch.
// Winning a super over counts as a win. Its runs do not count towards net run rate.
export function computeStandings({ teamIds, points, matches }) {
  const rateMatches = matches.filter(({ innings }) => innings.length > 0).map(({ homeId, awayId, innings: [first, second = null] }) => {
    const homeFirst = first.side === 'home';
    return { firstTeamId: homeFirst ? homeId : awayId, secondTeamId: homeFirst ? awayId : homeId, first, second };
  });

  const rows = teamIds.map((teamId) => {
    const row = { teamId, played: 0, won: 0, lost: 0, tied: 0, noResult: 0, points: 0, form: [] };
    for (const { homeId, awayId, result } of matches) {
      if (teamId !== homeId && teamId !== awayId) continue;
      const side = teamId === homeId ? 'home' : 'away';
      const outcome = outcomeFor(side, result);
      const { first, second } = pointsForResult({ type: result.type, winner: result.winner === 'home' ? 'FIRST' : 'SECOND' }, points);
      row.played += 1;
      row.points += side === 'home' ? first : second;
      row.form.push(outcome);
      row[{ W: 'won', L: 'lost', T: 'tied', N: 'noResult' }[outcome]] += 1;
    }
    return { ...row, netRunRate: computeNetRunRate(teamId, rateMatches) };
  });

  return rows.sort((a, b) => b.points - a.points || b.netRunRate - a.netRunRate || b.won - a.won);
}
