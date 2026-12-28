import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { DEFAULT_FORMAT, FORMAT, MATCH_STATUS, ROLE, TEAM_STATUS } from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { Team } from '../teams/team.model.js';
import { listTeams } from '../teams/teams.service.js';
import { Match } from '../matches/match.model.js';
import { deleteLogs } from '../scoring/scoring.service.js';
import { Player } from '../teams/player.model.js';
import { listScorers } from './scorers.service.js';
import { Membership } from './membership.model.js';
import { Tournament } from './tournament.model.js';

const newLinkToken = () => randomBytes(16).toString('base64url');
const forbidden = () => new AppError(403, 'FORBIDDEN', 'You do not have access to this tournament');

const presentTournament = ({ id, name, venue, startsOn, rules, points, format = DEFAULT_FORMAT }) => ({
  id, name, venue, startsOn, rules, points, format,
});
const presentChampion = (team) => (team ? { id: team.id, name: team.name, shortName: team.shortName } : null);

export async function createTournament(userId, details) {
  const tournamentId = new mongoose.Types.ObjectId();
  // The role comes first: a leftover role is harmless, a tournament nobody can manage is not.
  await Membership.create({ tournamentId, userId, role: ROLE.ORGANIZER });
  const tournament = await Tournament.create({
    ...details,
    _id: tournamentId,
    registration: { token: newLinkToken(), open: true },
    scorerToken: newLinkToken(),
  });
  return presentTournament(tournament);
}

// Everything that makes a tournament the user's: roles in it, and teams entered in it.
export async function findMyPlaces(userId) {
  const [memberships, teams] = await Promise.all([
    Membership.find({ userId }).lean(),
    Team.find({ captainId: userId }).lean(),
  ]);
  return { memberships, teams, tournamentIds: [...memberships, ...teams].map((item) => item.tournamentId) };
}

export async function listMyTournaments(userId) {
  const { memberships, teams, tournamentIds } = await findMyPlaces(userId);
  const inThese = { tournamentId: { $in: tournamentIds } };
  const [tournaments, matches, entered] = await Promise.all([
    Tournament.find({ _id: { $in: tournamentIds } }).sort({ createdAt: -1 }).populate('championId', 'name shortName'),
    Match.find(inThese).select('tournamentId status').lean(),
    Team.find({ ...inThese, status: TEAM_STATUS.APPROVED }).select('tournamentId').lean(),
  ]);

  return tournaments.map((tournament) => {
    const inThis = (item) => tournament._id.equals(item.tournamentId);
    const team = teams.find(inThis);
    const fixtures = matches.filter(inThis);
    return {
      id: tournament.id,
      name: tournament.name,
      venue: tournament.venue,
      startsOn: tournament.startsOn,
      roles: memberships.filter(inThis).map(({ role }) => role),
      myTeam: team ? { name: team.name, status: team.status } : null,
      teamCount: entered.filter(inThis).length,
      matchCount: fixtures.length,
      champion: presentChampion(tournament.championId),
      playedCount: fixtures.filter(({ status }) => status === MATCH_STATUS.COMPLETED).length,
    };
  });
}

// The tournament and the user's part in it. Refuses anyone who has none.
export async function openTournament(tournamentId, userId) {
  if (!mongoose.isValidObjectId(tournamentId)) throw forbidden();
  const [tournament, memberships, ownsTeam] = await Promise.all([
    Tournament.findById(tournamentId),
    Membership.find({ tournamentId, userId }).lean(),
    Team.exists({ tournamentId, captainId: userId }),
  ]);
  if (!tournament || (memberships.length === 0 && !ownsTeam)) throw forbidden();

  return { tournament, isOrganizer: memberships.some(({ role }) => role === ROLE.ORGANIZER) };
}

// From the first toss, or the first match called off.
const hasBegun = (tournamentId) => Match.exists({ tournamentId, status: { $ne: MATCH_STATUS.SCHEDULED } });

export async function getTournament(tournamentId, userId) {
  const { tournament, isOrganizer } = await openTournament(tournamentId, userId);
  const { token, open } = tournament.registration;
  const [teams, scorers, matchCount, begun, champion] = await Promise.all([
    listTeams(tournamentId, { userId, isOrganizer }),
    isOrganizer ? listScorers(tournamentId) : null,
    Match.countDocuments({ tournamentId }),
    hasBegun(tournamentId),
    tournament.championId && Team.findById(tournament.championId),
  ]);
  return {
    tournament: presentTournament(tournament),
    isOrganizer,
    registration: isOrganizer ? { token, open } : null,
    scoring: isOrganizer ? { token: tournament.scorerToken ?? null, scorers } : null,
    teams,
    matchCount,
    canDelete: isOrganizer && !begun,
    champion: presentChampion(champion),
  };
}

// Changing how the title is won must not undo what has been played.
async function checkFormatChange(tournamentId, next) {
  const { format: now = DEFAULT_FORMAT } = await Tournament.findById(tournamentId).select('format').lean();
  const { KNOCKOUT } = FORMAT;
  if (now.type !== next.type && [now.type, next.type].includes(KNOCKOUT) && (await Match.exists({ tournamentId }))) {
    throw new AppError(409, 'FIXTURES_MADE', 'Delete the fixtures before changing to or from a knockout');
  }
  const changesPlayoffs = now.type !== next.type || (next.type === FORMAT.LEAGUE_PLAYOFFS && now.playoffs !== next.playoffs);
  if (changesPlayoffs && (await Match.exists({ tournamentId, stage: { $ne: null }, status: { $ne: MATCH_STATUS.SCHEDULED } }))) {
    throw new AppError(409, 'PLAYOFFS_STARTED', 'The playoffs have started, so how the title is won can’t be changed');
  }
}

// Run syncTournament afterwards.
export async function updateTournament(tournamentId, details) {
  if (details.format) await checkFormatChange(tournamentId, details.format);
  return presentTournament(await Tournament.findByIdAndUpdate(tournamentId, details, { returnDocument: 'after' }));
}

// Deletes the tournament with its teams, players and fixtures, unless play has begun. Returns the ids of its matches.
export async function deleteTournament(tournamentId) {
  if (await hasBegun(tournamentId)) {
    throw new AppError(409, 'TOURNAMENT_STARTED', 'This tournament has started, so it can’t be deleted');
  }
  const [matchIds, teamIds] = await Promise.all([Match.distinct('_id', { tournamentId }), Team.distinct('_id', { tournamentId })]);
  await Tournament.deleteOne({ _id: tournamentId });
  await Promise.all([Match.deleteMany({ tournamentId }), deleteLogs(matchIds), Player.deleteMany({ teamId: { $in: teamIds } })]);
  await Team.deleteMany({ tournamentId });
  // The roles go last, so the organizer can try again if something above fails.
  await Membership.deleteMany({ tournamentId });
  return matchIds;
}

async function updateRegistration(tournamentId, change) {
  const { registration } = await Tournament.findByIdAndUpdate(tournamentId, change, {
    returnDocument: 'after',
  });
  return { token: registration.token, open: registration.open };
}

export const setRegistrationOpen = (tournamentId, open) =>
  updateRegistration(tournamentId, { 'registration.open': open });

export const resetRegistrationLink = (tournamentId) =>
  updateRegistration(tournamentId, { 'registration.token': newLinkToken() });

export async function resetScorerLink(tournamentId) {
  const scorerToken = newLinkToken();
  await Tournament.updateOne({ _id: tournamentId }, { scorerToken });
  return { token: scorerToken };
}
