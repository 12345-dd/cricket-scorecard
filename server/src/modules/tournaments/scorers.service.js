import mongoose from 'mongoose';
import { MATCH_STATUS, ROLE } from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { Match } from '../matches/match.model.js';
import { Membership } from './membership.model.js';
import { Tournament } from './tournament.model.js';

// Everyone who can be given a match to score. The organizer is one of them.
export async function listScorers(tournamentId) {
  const members = await Membership.find({ tournamentId, role: { $in: [ROLE.ORGANIZER, ROLE.SCORER] } })
    .sort({ createdAt: 1 })
    .populate('userId', 'name');
  const people = new Map();
  for (const { userId: user, role } of members) {
    const isOrganizer = role === ROLE.ORGANIZER || Boolean(people.get(user.id)?.isOrganizer);
    people.set(user.id, { id: user.id, name: user.name, isOrganizer });
  }
  return [...people.values()];
}

async function findByLink(token) {
  const tournament = await Tournament.findOne({ scorerToken: token });
  if (!tournament) {
    throw new AppError(404, 'LINK_NOT_FOUND', 'This link no longer works. Ask the organizer for a new one');
  }
  return tournament;
}

export async function getScorerInvite(token) {
  const { name, venue, startsOn } = await findByLink(token);
  return { name, venue, startsOn };
}

export async function acceptScorerInvite(token, userId) {
  const tournament = await findByLink(token);
  const role = { tournamentId: tournament._id, userId, role: ROLE.SCORER };
  await Membership.updateOne(role, role, { upsert: true });
  return { tournamentId: tournament.id };
}

// Their finished matches keep their name. The rest need someone else.
export async function removeScorer(tournamentId, userId) {
  if (!mongoose.isValidObjectId(userId)) return;
  await Membership.deleteOne({ tournamentId, userId, role: ROLE.SCORER });
  if (await Membership.exists({ tournamentId, userId, role: ROLE.ORGANIZER })) return;
  await Match.updateMany(
    { tournamentId, scorerId: userId, status: { $ne: MATCH_STATUS.COMPLETED } },
    { scorerId: null },
  );
}
