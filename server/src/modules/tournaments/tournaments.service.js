import mongoose from 'mongoose';
import { ROLE } from '@cricket/shared';
import { Membership } from './membership.model.js';

// How many tournaments the user is in, by role. A captain also counts as playing, once.
export async function countMyRoles(userId) {
  const rows = await Membership.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: { $cond: [{ $eq: ['$role', ROLE.CAPTAIN] }, ROLE.PLAYER, '$role'] },
        tournaments: { $addToSet: '$tournamentId' },
      },
    },
  ]);
  const count = (role) => rows.find((row) => row._id === role)?.tournaments.length ?? 0;
  return {
    organising: count(ROLE.ORGANIZER),
    scoring: count(ROLE.SCORER),
    playing: count(ROLE.PLAYER),
  };
}
