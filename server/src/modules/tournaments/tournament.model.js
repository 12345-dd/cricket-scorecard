import mongoose from 'mongoose';

const { Mixed } = mongoose.Schema.Types;

const tournamentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    venue: { type: String, default: '' },
    startsOn: { type: String, default: null },
    // Both are checked by tournament.schema.js before they get here.
    rules: { type: Mixed, required: true },
    points: { type: Mixed, required: true },
    registration: {
      token: { type: String, required: true, unique: true },
      open: { type: Boolean, default: true },
    },
    // Anyone signed in who opens this link becomes a scorer.
    scorerToken: { type: String },
  },
  { timestamps: true },
);

tournamentSchema.index(
  { scorerToken: 1 },
  { unique: true, partialFilterExpression: { scorerToken: { $exists: true } } },
);

export const Tournament = mongoose.model('Tournament', tournamentSchema);
