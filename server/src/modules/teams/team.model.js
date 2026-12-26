import mongoose from 'mongoose';
import { TEAM_STATUS } from '@cricket/shared';

const { ObjectId } = mongoose.Schema.Types;

const teamSchema = new mongoose.Schema(
  {
    tournamentId: { type: ObjectId, required: true, ref: 'Tournament' },
    name: { type: String, required: true },
    nameKey: { type: String, required: true },
    shortName: { type: String, required: true },
    // Left out when the organizer added the team.
    captainId: { type: ObjectId, ref: 'User' },
    status: { type: String, required: true, enum: Object.values(TEAM_STATUS) },
  },
  { timestamps: true },
);

teamSchema.index({ tournamentId: 1, nameKey: 1 }, { unique: true });
teamSchema.index({ tournamentId: 1, status: 1 });
// One team per captain in each tournament.
teamSchema.index(
  { captainId: 1, tournamentId: 1 },
  { unique: true, partialFilterExpression: { captainId: { $exists: true } } },
);

export const Team = mongoose.model('Team', teamSchema);
