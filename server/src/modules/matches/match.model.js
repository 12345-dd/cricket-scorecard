import mongoose from 'mongoose';
import { MATCH_STATUS, TOSS_DECISION } from '@cricket/shared';

const { Mixed, ObjectId } = mongoose.Schema.Types;

// The name, role and captain are kept as they were on the day.
const pickSchema = new mongoose.Schema(
  {
    playerId: { type: ObjectId, required: true },
    name: { type: String, required: true },
    role: { type: String, default: null },
    isCaptain: { type: Boolean, default: false },
  },
  { _id: false },
);

const matchSchema = new mongoose.Schema(
  {
    tournamentId: { type: ObjectId, required: true, ref: 'Tournament' },
    // Home and away only tell the two teams apart.
    homeId: { type: ObjectId, required: true, ref: 'Team' },
    awayId: { type: ObjectId, required: true, ref: 'Team' },
    // The two teams, and which meeting it is. For a playoff, its stage.
    pairKey: { type: String, required: true },
    // SF1, FINAL and so on for a playoff or knockout match. null in the league.
    stage: { type: String, default: null },
    number: { type: Number, required: true },
    playsOn: { type: String, default: null },
    startsAt: { type: String, default: null },
    scorerId: { type: ObjectId, ref: 'User', default: null },
    status: { type: String, required: true, enum: Object.values(MATCH_STATUS), default: MATCH_STATUS.SCHEDULED },
    // Called off before a ball was bowled. A match stopped later has that in its scoring log.
    abandoned: { type: Boolean, default: false },
    // Set together at the toss.
    toss: {
      type: { winner: { type: String, enum: ['home', 'away'] }, decision: { type: String, enum: Object.values(TOSS_DECISION) } },
      default: null,
      _id: false,
    },
    home: [pickSchema],
    away: [pickSchema],
    // A copy, so changing the tournament's rules never changes a match that has begun.
    rules: { type: Mixed, default: null },
    // In the private link of the stream overlay.
    overlayToken: { type: String, default: null },
    // A summary of the scoring log, for lists. The log itself is in MatchEvent.
    lastSeq: { type: Number, default: 0 },
    score: { type: Mixed, default: [] },
    result: { type: Mixed, default: null },
    manOfTheMatch: { type: Mixed, default: null },
  },
  { timestamps: true },
);

// The same match is never made twice.
matchSchema.index({ tournamentId: 1, pairKey: 1 }, { unique: true });
matchSchema.index({ scorerId: 1 });

export const Match = mongoose.model('Match', matchSchema);
