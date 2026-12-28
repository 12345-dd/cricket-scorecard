import { addLines, FORM, MATCH_STATUS, matchLines } from '@cricket/shared';
import mongoose from 'mongoose';
import { AppError } from '../../utils/app-error.js';
import { Match } from '../matches/match.model.js';
import { computeFinished } from '../scoring/scoring.service.js';
import { Player } from '../teams/player.model.js';
import { Team } from '../teams/team.model.js';
import { openTournament } from '../tournaments/tournaments.service.js';

const idsOf = (picks) => picks.map(({ playerId }) => playerId.toString());

// Finished matches with what everyone did in them: [{ match, result, lines }].
// Worked out from the scoring logs each time, so corrections to old matches always count.
async function finishedLines(filter) {
  const matches = await Match.find({ ...filter, status: MATCH_STATUS.COMPLETED, abandoned: { $ne: true } });
  return (await computeFinished(matches)).map(({ match, innings, result }) => ({
    match, result, lines: matchLines({ home: idsOf(match.home), away: idsOf(match.away) }, innings),
  }));
}

const presentTeam = ({ id, name, shortName }) => ({ id, name, shortName });

// Everyone who has played, with their totals.
export async function getTournamentStats(tournamentId, userId) {
  await openTournament(tournamentId, userId);
  const played = await finishedLines({ tournamentId });
  const byPlayer = new Map();
  for (const { lines } of played) {
    for (const [id, line] of lines) byPlayer.set(id, [...(byPlayer.get(id) ?? []), line]);
  }
  const players = await Player.find({ _id: { $in: [...byPlayer.keys()] } });
  const teams = new Map((await Team.find({ tournamentId })).map((team) => [team.id, presentTeam(team)]));
  return {
    matchCount: played.length,
    players: players.map((player) => ({
      id: player.id,
      name: player.name,
      role: player.role,
      isCaptain: player.isCaptain,
      isMe: Boolean(player.userId?.equals(userId)),
      team: teams.get(player.teamId.toString()),
      stats: addLines(byPlayer.get(player.id)),
    })),
  };
}

const playedIn = (playerIds) => ({ $or: [{ 'home.playerId': { $in: playerIds } }, { 'away.playerId': { $in: playerIds } }] });
const outcomeOf = ({ type, winner }, side) =>
  type === 'NO_RESULT' ? FORM.NO_RESULT : type === 'TIE' ? FORM.TIED : winner === side ? FORM.WON : FORM.LOST;
const dayOf = ({ playsOn, updatedAt }) => playsOn ?? updatedAt.toISOString().slice(0, 10);

// The matches some players were in, newest first: [{ …match, team, opponent, outcome, line }].
async function gamesOf(playerIds, filter = {}) {
  const played = await finishedLines({ ...filter, ...playedIn(playerIds) });
  await Match.populate(played.map(({ match }) => match), [
    { path: 'homeId', select: 'name shortName' }, { path: 'awayId', select: 'name shortName' }, { path: 'tournamentId', select: 'name' },
  ]);
  return played
    .sort((a, b) => dayOf(b.match).localeCompare(dayOf(a.match)) || b.match.number - a.match.number)
    .flatMap(({ match, result, lines }) =>
      playerIds.filter((id) => lines.has(id)).map((id) => {
        const side = idsOf(match.home).includes(id) ? 'home' : 'away';
        const [own, other] = side === 'home' ? [match.homeId, match.awayId] : [match.awayId, match.homeId];
        return {
          id: match.id,
          number: match.number,
          stage: match.stage,
          playsOn: match.playsOn,
          tournament: { id: match.tournamentId.id, name: match.tournamentId.name },
          team: presentTeam(own),
          opponent: presentTeam(other),
          outcome: outcomeOf(result, side),
          line: lines.get(id),
        };
      }),
    );
}

export async function getPlayerGames(tournamentId, playerId, userId) {
  await openTournament(tournamentId, userId);
  const player = mongoose.isValidObjectId(playerId) && (await Player.findById(playerId));
  if (!player || !(await Team.exists({ _id: player.teamId, tournamentId }))) {
    throw new AppError(404, 'NOT_FOUND', 'This player is not in the tournament');
  }
  return gamesOf([player.id], { tournamentId });
}

// Every place in a squad that belongs to the user, added up.
export async function getCareer(userId) {
  const players = await Player.find({ userId });
  const games = players.length > 0 ? await gamesOf(players.map(({ id }) => id)) : [];
  return { isLinked: players.length > 0, stats: addLines(games.map(({ line }) => line)), games };
}
