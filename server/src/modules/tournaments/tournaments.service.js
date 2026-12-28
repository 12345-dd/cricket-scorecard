import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { MATCH_STATUS, ROLE, TEAM_STATUS } from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { Team } from '../teams/team.model.js';
import { listTeams } from '../teams/teams.service.js';
import { Match } from '../matches/match.model.js';
import { listScorers } from './scorers.service.js';
import { Membership } from './membership.model.js';
import { Tournament } from './tournament.model.js';

const newLinkToken = () => randomBytes(16).toString('base64url');
const forbidden = () => new AppError(403, 'FORBIDDEN', 'You do not have access to this tournament');

const presentTournament = ({ id, name, venue, startsOn, rules, points }) => ({
  id, name, venue, startsOn, rules, points,
});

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
    Tournament.find({ _id: { $in: tournamentIds } }).sort({ createdAt: -1 }),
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

export async function getTournament(tournamentId, userId) {
  const { tournament, isOrganizer } = await openTournament(tournamentId, userId);
  const { token, open } = tournament.registration;
  const [teams, scorers, matchCount] = await Promise.all([
    listTeams(tournamentId, { userId, isOrganizer }),
    isOrganizer ? listScorers(tournamentId) : null,
    Match.countDocuments({ tournamentId }),
  ]);
  return {
    tournament: presentTournament(tournament),
    isOrganizer,
    registration: isOrganizer ? { token, open } : null,
    scoring: isOrganizer ? { token: tournament.scorerToken ?? null, scorers } : null,
    teams,
    matchCount,
  };
}

export const updateTournament = async (tournamentId, details) =>
  presentTournament(await Tournament.findByIdAndUpdate(tournamentId, details, { returnDocument: 'after' }));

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
