import mongoose from 'mongoose';
import { MAX_INNINGS } from '@cricket/shared';

const { Mixed, ObjectId } = mongoose.Schema.Types;

// Entries are only ever added. Undo and edit are entries too.
const matchEventSchema = new mongoose.Schema(
  {
    matchId: { type: ObjectId, required: true, ref: 'Match' },
    seq: { type: Number, required: true },
    // Made by the scorer's device, so sending an entry again never adds it twice.
    clientEventId: { type: String, required: true },
    innings: { type: Number, required: true, min: 1, max: MAX_INNINGS },
    event: { type: Mixed, required: true },
    userId: { type: ObjectId, required: true, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Two devices can never both take the same place in the log.
matchEventSchema.index({ matchId: 1, seq: 1 }, { unique: true });
matchEventSchema.index({ matchId: 1, clientEventId: 1 }, { unique: true });

export const MatchEvent = mongoose.model('MatchEvent', matchEventSchema);
