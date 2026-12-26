import { z } from 'zod';

export const rulesSchema = z
  .strictObject({
    oversPerInnings: z.number().int().min(1).max(50),
    ballsPerOver: z.number().int().min(4).max(8),
    playersPerSide: z.number().int().min(2).max(11),
    // null means no limit.
    maxOversPerBowler: z.number().int().min(1).max(50).nullable(),
    wideRuns: z.number().int().min(0).max(5),
    noBallRuns: z.number().int().min(0).max(5),
    freeHitOnNoBall: z.boolean(),
  })
  .refine(
    (rules) =>
      rules.maxOversPerBowler === null ||
      rules.maxOversPerBowler * rules.playersPerSide >= rules.oversPerInnings,
    { path: ['maxOversPerBowler'], message: 'Too low for the team to bowl every over' },
  );
