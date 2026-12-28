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
    // Tournaments saved before there was a choice have none, and are a plain league.
    format: { type: Mixed },
    // Team ids in order: as drawn for a knockout, or as they finished the league.
    seeds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
    // Days and times kept for the playoffs, by stage: { FINAL: { playsOn, startsAt } }.
    stageSlots: { type: Mixed },
    // null until someone wins.
    championId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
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
