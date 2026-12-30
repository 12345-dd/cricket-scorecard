import { MAX_SQUAD, nameKey, ROLE, TEAM_STATUS } from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { isDuplicate } from '../../utils/is-duplicate.js';
import { Match } from '../matches/match.model.js';
import { User } from '../auth/user.model.js';
import { Membership } from '../tournaments/membership.model.js';
import { Tournament } from '../tournaments/tournament.model.js';
import { requireNotPlaying } from './player-links.service.js';
import { Player } from './player.model.js';
import { Team } from './team.model.js';

const conflict = (code, field, message) => new AppError(409, code, message, { [field]: message });

function explainDuplicate(error) {
  if (isDuplicate(error, 'captainId')) {
    return new AppError(409, 'ALREADY_REGISTERED', 'You have already entered a team in this tournament');
  }
  if (isDuplicate(error, 'teamId')) {
    return conflict('PLAYER_NAME_TAKEN', 'players', 'A player with this name is already in the squad');
  }
  if (isDuplicate(error, 'nameKey')) {
    return conflict('TEAM_NAME_TAKEN', 'name', 'Another team in this tournament has this name');
  }
  return error;
}

export const presentPlayer = ({ id, name, role, isCaptain }) => ({ id, name, role, isCaptain });

// Organizers see every team. Others see approved teams and their own.
export async function listTeams(tournamentId, { userId, isOrganizer }) {
  const visible = isOrganizer ? {} : { $or: [{ status: TEAM_STATUS.APPROVED }, { captainId: userId }] };
  const teams = await Team.find({ tournamentId, ...visible })
    .sort({ createdAt: 1 })
    .populate('captainId', 'name');
  const players = await Player.find({ teamId: { $in: teams.map((team) => team._id) } }).sort({ _id: 1 });

  return teams.map((team) => {
    const canEdit = isOrganizer || team.captainId?.id === userId;
    return {
      id: team.id,
      name: team.name,
      shortName: team.shortName,
      status: team.status,
      captainName: team.captainId?.name ?? null,
      canEdit,
      players: players
        .filter((player) => player.teamId.equals(team._id))
        .map((player) => ({
          ...presentPlayer(player),
          isMe: Boolean(player.userId?.equals(userId)),
          ...(canEdit && { isLinked: Boolean(player.userId) }),
        })),
    };
  });
}

async function createTeam({ players, ...team }) {
  let created;
  try {
    created = await Team.create({ ...team, nameKey: nameKey(team.name) });
    await Player.insertMany(
      players.map((player) => ({ ...player, teamId: created._id, nameKey: nameKey(player.name) })),
    );
    return { id: created.id };
  } catch (error) {
    // Do not leave a team behind with half a squad.
    if (created) await Promise.all([Team.deleteOne({ _id: created._id }), Player.deleteMany({ teamId: created._id })]);
    throw explainDuplicate(error);
  }
}

// Puts someone with an account first in a new squad. They may have typed their own name in the list too.
async function withAccount(players, userId, details) {
  const { name } = await User.findById(userId);
  const squad = [{ name, userId, ...details }, ...players.filter((player) => nameKey(player.name) !== nameKey(name))];
  if (squad.length > MAX_SQUAD) {
    throw new AppError(400, 'INVALID_INPUT', 'Check the form', {
      players: `A squad can have up to ${MAX_SQUAD} players, including you`,
    });
  }
  return squad;
}

export async function addTeam(tournamentId, userId, { players, me, ...details }) {
  if (me) await requireNotPlaying(tournamentId, userId);
  const team = await createTeam({
    ...details,
    tournamentId,
    status: TEAM_STATUS.APPROVED,
    players: me ? await withAccount(players, userId, me) : players,
  });
  if (me) {
    const role = { tournamentId, userId, role: ROLE.PLAYER };
    await Membership.updateOne({ ...role }, { ...role }, { upsert: true });
  }
  return team;
}

async function findByLink(token) {
  const tournament = await Tournament.findOne({ 'registration.token': token });
  if (!tournament) {
    throw new AppError(404, 'LINK_NOT_FOUND', 'This link no longer works. Ask the organizer for a new one');
  }
  return tournament;
}

export async function getInvitation(token) {
  const { name, venue, startsOn, rules, registration } = await findByLink(token);
  return { name, venue, startsOn, rules, open: registration.open };
}

export async function registerTeam(token, userId, { players, captainPlays, captainRole, ...details }) {
  const tournament = await findByLink(token);
  if (!tournament.registration.open) {
    throw new AppError(409, 'REGISTRATION_CLOSED', 'Registration for this tournament is closed');
  }

  let squad = players;
  if (captainPlays) {
    // They lead the team unless they chose someone else.
    squad = await withAccount(players, userId, { role: captainRole, isCaptain: !players.some(({ isCaptain }) => isCaptain) });
  }
  const team = await createTeam({
    ...details,
    tournamentId: tournament._id,
    captainId: userId,
    status: TEAM_STATUS.PENDING,
    players: squad,
  });
  return { teamId: team.id, tournamentId: tournament.id };
}

export async function updateTeam(team, { name, shortName }) {
  try {
    await Team.updateOne({ _id: team._id }, { name, shortName, nameKey: nameKey(name) });
  } catch (error) {
    throw explainDuplicate(error);
  }
}

async function requireNoFixtures(team) {
  const { _id, tournamentId } = team;
  // seeds: a team that skips the first round of a knockout has no match yet, but is in the draw.
  const [match, drawn] = await Promise.all([
    Match.exists({ tournamentId, $or: [{ homeId: _id }, { awayId: _id }] }),
    Tournament.exists({ _id: tournamentId, seeds: _id }),
  ]);
  if (match || drawn) {
    throw new AppError(409, 'IN_FIXTURES', `${team.name} is in the fixtures. Delete its matches first`);
  }
}

// Everyone in the squad who has linked their name to an account. A captain has their own role.
async function linkedPlayers({ _id, tournamentId, captainId }) {
  const userIds = await Player.distinct('userId', { teamId: _id, userId: { $ne: null } });
  return userIds.filter((userId) => !captainId?.equals(userId)).map((userId) => ({ tournamentId, userId, role: ROLE.PLAYER }));
}

async function setPlayerRoles(team, areIn) {
  const roles = await linkedPlayers(team);
  await Promise.all(roles.map((role) => (areIn ? Membership.updateOne(role, role, { upsert: true }) : Membership.deleteOne(role))));
}

// The captain's and players' roles follow the team's approval.
export async function setTeamStatus(team, status) {
  if (status !== TEAM_STATUS.APPROVED) await requireNoFixtures(team);
  await Team.updateOne({ _id: team._id }, { status });
  await setPlayerRoles(team, status === TEAM_STATUS.APPROVED);
  if (!team.captainId) return;
  const role = { tournamentId: team.tournamentId, userId: team.captainId, role: ROLE.CAPTAIN };
  if (status === TEAM_STATUS.APPROVED) await Membership.updateOne(role, role, { upsert: true });
  else await Membership.deleteOne(role);
}

export async function removeTeam(team) {
  await requireNoFixtures(team);
  if (team.captainId) {
    const { tournamentId, captainId } = team;
    await Membership.deleteOne({ tournamentId, userId: captainId, role: ROLE.CAPTAIN });
  }
  await setPlayerRoles(team, false);
  await Player.deleteMany({ teamId: team._id });
  await Team.deleteOne({ _id: team._id });
}

const keepOneCaptain = (team, playerId) =>
  Player.updateMany({ teamId: team._id, _id: { $ne: playerId }, isCaptain: true }, { isCaptain: false });

export async function addPlayers(team, players) {
  const existing = await Player.find({ teamId: team._id }).lean();
  const invalid = (message) => new AppError(400, 'INVALID_INPUT', 'Check the form', { players: message });

  if (existing.length + players.length > MAX_SQUAD) {
    throw invalid(`A squad can have up to ${MAX_SQUAD} players`);
  }
  // Checked first so that a pasted list is added completely or not at all.
  const taken = players.find(({ name }) => existing.some((player) => player.nameKey === nameKey(name)));
  if (taken) throw invalid(`${taken.name} is already in the squad`);

  try {
    const added = await Player.insertMany(players.map((player) => ({ ...player, teamId: team._id, nameKey: nameKey(player.name) })));
    const captain = added.find(({ isCaptain }) => isCaptain);
    if (captain) await keepOneCaptain(team, captain._id);
  } catch (error) {
    throw explainDuplicate(error);
  }
}

export async function updatePlayer(team, playerId, { role, isCaptain }) {
  const player = await Player.findOneAndUpdate({ _id: playerId, teamId: team._id }, { role, isCaptain });
  if (!player) throw new AppError(404, 'NOT_FOUND', 'This player is no longer in the squad');
  if (isCaptain) await keepOneCaptain(team, playerId);
}

export async function removePlayer(team, playerId) {
  const { tournamentId } = team;
  if (await Match.exists({ tournamentId, $or: [{ 'home.playerId': playerId }, { 'away.playerId': playerId }] })) {
    throw new AppError(409, 'IN_MATCH', 'This player is in the side for a match, so they stay in the squad');
  }
  const player = await Player.findOneAndDelete({ _id: playerId, teamId: team._id });
  if (player?.userId) await Membership.deleteOne({ tournamentId, userId: player.userId, role: ROLE.PLAYER });
}
