import { z } from 'zod';
import {
  DELIVERY_KIND,
  DISMISSAL,
  EVENT,
  INNINGS_END,
  REVISION,
  RUNS_FROM,
  SIDE,
  WICKET_END,
} from '../events.js';

const playerId = z.string().min(1);

const strikerDismissal = z.strictObject({
  kind: z.enum([
    DISMISSAL.BOWLED,
    DISMISSAL.CAUGHT,
    DISMISSAL.LBW,
    DISMISSAL.STUMPED,
    DISMISSAL.HIT_WICKET,
    DISMISSAL.HIT_BALL_TWICE,
  ]),
  fielderId: playerId.optional(),
});

// Either batter can be out, at either end, so the scorer has to say which.
const eitherBatterDismissal = z.strictObject({
  kind: z.enum([DISMISSAL.RUN_OUT, DISMISSAL.OBSTRUCTING_FIELD]),
  playerOutId: playerId,
  end: z.enum(WICKET_END),
  fielderId: playerId.optional(),
});

const deliverySchema = z
  .strictObject({
    type: z.literal(EVENT.DELIVERY),
    kind: z.enum(DELIVERY_KIND).default(DELIVERY_KIND.LEGAL),
    // Runs scored on top of any wide or no-ball penalty.
    runs: z.number().int().min(0).max(10).default(0),
    runsFrom: z.enum(RUNS_FROM).default(RUNS_FROM.BAT),
    // True only for a direct boundary, not for overthrows that reach the rope.
    boundary: z.boolean().default(false),
    // Adds that wall's declared runs to any runs the batters ran.
    wallZoneId: z.string().min(1).nullable().default(null),
    wicket: z.discriminatedUnion('kind', [strikerDismissal, eitherBatterDismissal]).nullable().default(null),
  })
  .refine((ball) => !ball.boundary || ball.runs === 4 || ball.runs === 6, {
    path: ['boundary'],
    message: 'A boundary must be 4 or 6 runs',
  });

export const scoringEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal(EVENT.BATTER_IN), playerId }),
  z.strictObject({
    type: z.literal(EVENT.BATTER_RETIRED),
    playerId,
    // Retired hurt can bat again and is not a wicket. Retired out is a wicket.
    out: z.boolean(),
  }),
  z.strictObject({
    type: z.literal(EVENT.BOWLER_CHANGED),
    playerId,
    // Lets a bowler break the over limits, when nobody else is allowed to bowl.
    exception: z.literal(true).optional(),
  }),
  z.strictObject({ type: z.literal(EVENT.STRIKE_SWAPPED) }),
  deliverySchema,
  // The bowler runs out a non-striker who leaves early. Not a ball of the over.
  z.strictObject({ type: z.literal(EVENT.NON_STRIKER_RUN_OUT) }),
  z.strictObject({ type: z.literal(EVENT.BATTER_TIMED_OUT), playerId }),
  z.strictObject({
    type: z.literal(EVENT.PENALTY_RUNS),
    awardedTo: z.enum(SIDE),
    runs: z.number().int().min(1).max(10).default(5),
  }),
  z.strictObject({
    type: z.literal(EVENT.INNINGS_CLOSED),
    reason: z.enum([INNINGS_END.NO_BATTERS_LEFT, INNINGS_END.STOPPED, INNINGS_END.ABANDONED]),
  }),
  // Rain takes overs away. overs: how many the innings now has in all.
  z.strictObject({
    type: z.literal(EVENT.OVERS_REVISED),
    overs: z.number().int().min(1).max(50),
    // The new target, when the umpires set their own. Otherwise it is worked out.
    target: z.number().int().min(1).max(999).optional(),
  }),
]);

const targetIds = z.array(z.string().min(1)).min(1).max(20);

export const revisionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal(REVISION.EVENTS_VOIDED), targetIds }),
  z.strictObject({
    type: z.literal(REVISION.EVENTS_REPLACED),
    targetIds,
    // Several, because changing a ball to a wicket also needs the new batter.
    replacements: z.array(scoringEventSchema).min(1).max(20),
  }),
]);

export const logEntrySchema = z.strictObject({
  id: z.uuid(),
  event: z.union([scoringEventSchema, revisionSchema]),
});
