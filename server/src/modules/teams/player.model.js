import mongoose from 'mongoose';
import { PLAYER_ROLE } from '@cricket/shared';

const { ObjectId } = mongoose.Schema.Types;

// A place in one team's squad. userId links it to an account, for career stats.
const playerSchema = new mongoose.Schema(
  {
    teamId: { type: ObjectId, required: true, ref: 'Team' },
    name: { type: String, required: true },
    nameKey: { type: String, required: true },
    // What they mainly do. null until someone chooses.
    role: { type: String, enum: [...Object.values(PLAYER_ROLE), null], default: null },
    // One player in each team leads it on the field. Team.captainId is the account that entered the team.
    isCaptain: { type: Boolean, default: false },
    userId: { type: ObjectId, ref: 'User', index: true },
    // In the private link that links this place to an account. Gone once it is used.
    linkToken: { type: String },
  },
  { timestamps: true },
);

playerSchema.index({ teamId: 1, nameKey: 1 }, { unique: true });
playerSchema.index({ linkToken: 1 }, { unique: true, partialFilterExpression: { linkToken: { $exists: true } } });

export const Player = mongoose.model('Player', playerSchema);
