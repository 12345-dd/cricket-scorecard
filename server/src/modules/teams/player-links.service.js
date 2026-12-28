import { randomBytes } from 'node:crypto';
import { ROLE, TEAM_STATUS } from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { Membership } from '../tournaments/membership.model.js';
import { Tournament } from '../tournaments/tournament.model.js';
import { Player } from './player.model.js';
import { Team } from './team.model.js';

// A private link lets one person claim one name in a squad. It works once.

const notInSquad = () => new AppError(404, 'NOT_FOUND', 'This player is no longer in the squad');

// The same link each time, until it is used or removed.
export async function getPlayerLink(team, playerId) {
  if (team.status !== TEAM_STATUS.APPROVED) throw new AppError(409, 'NOT_APPROVED', 'Approve the team first');
  const mine = { _id: playerId, teamId: team._id };
  await Player.updateOne({ ...mine, userId: null, linkToken: null }, { linkToken: randomBytes(16).toString('base64url') });
  const player = await Player.findOne(mine);
  if (!player) throw notInSquad();
  if (player.userId) throw new AppError(409, 'ALREADY_LINKED', `${player.name} is already linked to an account`);
  return { token: player.linkToken };
}

// Takes the name back from an account, and stops the link.
export async function unlinkPlayer(team, playerId) {
  const player = await Player.findOneAndUpdate({ _id: playerId, teamId: team._id }, { $unset: { userId: 1, linkToken: 1 } });
  if (!player) throw notInSquad();
  if (player.userId) await Membership.deleteOne({ tournamentId: team.tournamentId, userId: player.userId, role: ROLE.PLAYER });
}

async function findByLink(token) {
  const player = await Player.findOne({ linkToken: token });
  const team = player && (await Team.findOne({ _id: player.teamId, status: TEAM_STATUS.APPROVED }));
  if (!team) throw new AppError(404, 'LINK_NOT_FOUND', 'This link has been used or replaced. Ask your captain for a new one');
  return { player, team };
}

export async function getPlayerInvite(token) {
  const { player, team } = await findByLink(token);
  const { name, venue, startsOn } = await Tournament.findById(team.tournamentId);
  return { player: { name: player.name }, team: { id: team.id, name: team.name, shortName: team.shortName }, tournament: { name, venue, startsOn } };
}

export async function acceptPlayerInvite(token, userId) {
  const { player, team } = await findByLink(token);
  const { tournamentId } = team;
  const other = await Player.findOne({ userId, teamId: { $in: await Team.distinct('_id', { tournamentId }) } });
  if (other) throw new AppError(409, 'ALREADY_PLAYING', `You are already ${other.name} in this tournament`);

  // The role comes first: without it, they could not open the tournament.
  const role = { tournamentId, userId, role: ROLE.PLAYER };
  // Mongoose changes the objects it is given, so each call gets its own.
  await Membership.updateOne({ ...role }, { ...role }, { upsert: true });
  const { modifiedCount } = await Player.updateOne({ _id: player._id, linkToken: token }, { userId, $unset: { linkToken: 1 } });
  // Pressing the button twice is not someone else using the link.
  if (modifiedCount === 0 && !(await Player.exists({ _id: player._id, userId }))) {
    await Membership.deleteOne(role);
    throw new AppError(409, 'LINK_USED', 'Someone has just used this link. Ask your captain for a new one');
  }
  return { tournamentId: tournamentId.toString() };
}
