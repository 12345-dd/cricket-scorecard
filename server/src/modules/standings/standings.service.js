import { computeStandings, MATCH_STATUS, TEAM_STATUS } from '@cricket/shared';
import { Match } from '../matches/match.model.js';
import { inPlayingOrder } from '../matches/matches.service.js';
import { computeFinished } from '../scoring/scoring.service.js';
import { Team } from '../teams/team.model.js';
import { openTournament } from '../tournaments/tournaments.service.js';

// Worked out from the scoring logs each time, so corrections to old matches always count.
export async function getStandings(tournamentId, userId) {
  const { tournament } = await openTournament(tournamentId, userId);
  const [teams, matches] = await Promise.all([
    Team.find({ tournamentId, status: TEAM_STATUS.APPROVED }).sort({ _id: 1 }),
    Match.find({ tournamentId }),
  ]);
  const finished = await computeFinished(matches.filter(({ status }) => status === MATCH_STATUS.COMPLETED).sort(inPlayingOrder));

  const rows = computeStandings({
    teamIds: teams.map(({ id }) => id),
    points: tournament.points,
    matches: finished.map(({ match, innings, result }) => ({ homeId: match.homeId.toString(), awayId: match.awayId.toString(), innings, result })),
  });
  const teamOf = new Map(teams.map(({ id, name, shortName }) => [id, { id, name, shortName }]));
  return {
    rows: rows.map(({ teamId, ...row }) => ({ team: teamOf.get(teamId), ...row })),
    matchCount: matches.length,
    playedCount: finished.length,
  };
}
