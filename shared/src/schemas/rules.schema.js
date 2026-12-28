import { z } from 'zod';
import { bowlingCapacity } from '../bowling.limits.js';

const wallZoneSchema = z.strictObject({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(40),
  runs: z.number().int().min(1).max(6),
});

export const rulesSchema = z
  .strictObject({
    oversPerInnings: z.number().int().min(1).max(50),
    ballsPerOver: z.number().int().min(4).max(8),
    playersPerSide: z.number().int().min(2).max(11),
    // null means no limit.
    maxOversPerBowler: z.number().int().min(1).max(50).nullable(),
    // This many bowlers may bowl more than the others, up to extraBowlerOvers each.
    extraBowlers: z.number().int().min(0).max(2).default(0),
    extraBowlerOvers: z.number().int().min(1).max(50).nullable().default(null),
    wideRuns: z.number().int().min(0).max(5),
    noBallRuns: z.number().int().min(0).max(5),
    freeHitOnNoBall: z.boolean(),
    // When off, a wide still scores but uses up a ball of the over.
    rebowlWides: z.boolean(),
    lastManStands: z.boolean(),
    // Taken off the team total for each wicket.
    wicketPenaltyRuns: z.number().int().min(0).max(10),
    // Runs awarded when the ball comes off the bat and hits a wall.
    wallZones: z
      .array(wallZoneSchema)
      .max(8)
      .refine((zones) => new Set(zones.map((zone) => zone.id)).size === zones.length, {
        message: 'Wall ids must be unique',
      }),
  })
  .refine((rules) => bowlingCapacity(rules, rules.playersPerSide) >= rules.oversPerInnings, {
    path: ['maxOversPerBowler'],
    message: 'Too low for the team to bowl every over',
  })
  .refine(
    ({ maxOversPerBowler, extraBowlers, extraBowlerOvers }) =>
      maxOversPerBowler === null || extraBowlers === 0 || extraBowlerOvers > maxOversPerBowler,
    { path: ['extraBowlerOvers'], message: 'Must be more than the others bowl' },
  );
