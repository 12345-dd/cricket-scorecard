import { z } from 'zod';
import { lastStartOfDay, TOSS_DECISION } from '../fixtures.js';

const day = z.iso.date('Enter a valid date');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid time');
const id = z.string().regex(/^[a-f\d]{24}$/, 'Choose from the list');

export const createFixturesSchema = z
  .strictObject({
    // Without a first day, the matches are made with no dates.
    startsOn: day.nullable(),
    startsAt: time,
    minutesApart: z.number().int().min(10).max(600),
    matchesPerDay: z.number().int().min(1).max(20),
  })
  .refine((plan) => lastStartOfDay(plan) < 24 * 60, {
    path: ['matchesPerDay'],
    message: 'These would run past midnight',
  });

// Days and times are as shown on a clock at the ground, so they read the same everywhere.
export const matchDetailsSchema = z
  .strictObject({
    playsOn: day.nullable(),
    startsAt: time.nullable(),
    scorerId: id.nullable(),
  })
  .refine((match) => match.playsOn !== null || match.startsAt === null, {
    path: ['playsOn'],
    message: 'Choose a day as well',
  });

const side = z
  .array(id)
  .min(2, 'Pick at least 2 players')
  .max(11, 'Pick 11 players or fewer')
  .refine((players) => new Set(players).size === players.length, 'A player is picked twice');

export const tossSchema = z.strictObject({
  winner: z.enum(['home', 'away'], 'Choose who won the toss'),
  decision: z.enum(TOSS_DECISION, 'Choose what they will do'),
  home: side,
  away: side,
});
