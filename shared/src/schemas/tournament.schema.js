import { z } from 'zod';
import { rulesSchema } from './rules.schema.js';

const pointsValue = z.number().int().min(0).max(10);

const pointsSchema = z
  .strictObject({ win: pointsValue, shared: pointsValue, loss: pointsValue })
  .refine((points) => points.win > points.shared && points.shared >= points.loss, {
    path: ['win'],
    message: 'A win must be worth more than a tie, and a tie at least as much as a loss',
  });

export const DEFAULT_POINTS = Object.freeze({ win: 2, shared: 1, loss: 0 });

export const tournamentSchema = z.strictObject({
  name: z.string().trim().min(3, 'Enter a name of at least 3 characters').max(80, 'Use 80 characters or fewer'),
  venue: z.string().trim().max(120, 'Use 120 characters or fewer').default(''),
  // A calendar date, so it stays the same in every time zone.
  startsOn: z.iso.date('Enter a valid date').nullable().default(null),
  rules: rulesSchema,
  points: pointsSchema,
});

export const registrationSchema = z.strictObject({ open: z.boolean() });
