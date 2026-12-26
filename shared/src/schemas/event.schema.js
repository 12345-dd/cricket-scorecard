import { z } from 'zod';
import {
  DELIVERY_KIND,
  DISMISSAL,
  EVENT,
  INNINGS_END,
  RUNS_FROM,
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
  z.strictObject({ type: z.literal(EVENT.BOWLER_CHANGED), playerId }),
  z.strictObject({ type: z.literal(EVENT.STRIKE_SWAPPED) }),
  deliverySchema,
  z.strictObject({
    type: z.literal(EVENT.INNINGS_CLOSED),
    reason: z.enum([INNINGS_END.NO_BATTERS_LEFT, INNINGS_END.ABANDONED]),
  }),
]);
