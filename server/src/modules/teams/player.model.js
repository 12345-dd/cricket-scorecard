import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// A place in one team's squad. userId links it to an account, for career stats.
const playerSchema = new mongoose.Schema(
  {
    teamId: { type: ObjectId, required: true, ref: 'Team' },
    name: { type: String, required: true },
    nameKey: { type: String, required: true },
    userId: { type: ObjectId, ref: 'User', index: true },
  },
  { timestamps: true },
);

playerSchema.index({ teamId: 1, nameKey: 1 }, { unique: true });

export const Player = mongoose.model('Player', playerSchema);
