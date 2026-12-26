import mongoose from 'mongoose';
import { ROLE } from '@cricket/shared';

const { ObjectId } = mongoose.Schema.Types;

const membershipSchema = new mongoose.Schema(
  {
    tournamentId: { type: ObjectId, required: true },
    userId: { type: ObjectId, required: true, ref: 'User' },
    role: { type: String, required: true, enum: Object.values(ROLE) },
  },
  { timestamps: true },
);

membershipSchema.index({ tournamentId: 1, userId: 1, role: 1 }, { unique: true });
membershipSchema.index({ userId: 1 });

export const Membership = mongoose.model('Membership', membershipSchema);
