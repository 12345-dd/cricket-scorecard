import { Match } from '../matches/match.model.js';
import { syncTournament } from '../tournaments/progress.service.js';
import { openTournament } from '../tournaments/tournaments.service.js';

// The points table, the matches that decide the title, and the champion.
export async function getStandings(tournamentId, userId) {
  const { tournament } = await openTournament(tournamentId, userId);
  const { rows, league, teams, nodes, playedCount, leagueDone, championId } = await syncTournament(tournamentId);
  const stages = await Match.find({ tournamentId, stage: { $ne: null } });

  const teamOf = new Map(teams.map(({ id, name, shortName }) => [id, { id, name, shortName }]));
  const presentNode = ({ key, round, home, away, homeId, awayId, winnerId }) => {
    const match = stages.find(({ stage }) => stage === key);
    const { playsOn = null, startsAt = null } = match ?? tournament.stageSlots?.[key] ?? {};
    return {
      key, round, playsOn, startsAt, winnerId,
      home: { from: home, team: teamOf.get(homeId) ?? null },
      away: { from: away, team: teamOf.get(awayId) ?? null },
      match: match ? { id: match.id, status: match.status, score: match.score, result: match.result } : null,
    };
  };
  return {
    rows: rows.map(({ teamId, ...row }) => ({ team: teamOf.get(teamId), ...row })),
    matchCount: league.length,
    playedCount,
    leagueDone,
    bracket: nodes.map(presentNode),
    champion: teamOf.get(championId) ?? null,
  };
}
