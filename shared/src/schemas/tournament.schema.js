import { z } from 'zod';
import { fewestLeagueMatches, FORMAT, MAX_MEETINGS, MAX_TEAMS, PLAYOFFS } from '../format.js';
import { rulesSchema } from './rules.schema.js';

const pointsValue = z.number().int().min(0).max(10);

const pointsSchema = z
  .strictObject({ win: pointsValue, shared: pointsValue, loss: pointsValue })
  .refine((points) => points.win > points.shared && points.shared >= points.loss, {
    path: ['win'],
    message: 'A win must be worth more than a tie, and a tie at least as much as a loss',
  });

export const DEFAULT_POINTS = Object.freeze({ win: 2, shared: 1, loss: 0 });

export const formatSchema = z
  .strictObject({
    type: z.enum(FORMAT, 'Choose how the title is won'),
    teams: z.number().int().min(2, 'At least 2 teams').max(MAX_TEAMS, `${MAX_TEAMS} teams or fewer`),
    meetings: z.number().int().min(1).max(MAX_MEETINGS),
    leagueMatches: z.number().int().min(1).max(2000).nullable(),
    playoffs: z.enum(PLAYOFFS, 'Choose the playoffs'),
  })
  .refine(({ teams, leagueMatches }) => leagueMatches === null || leagueMatches >= fewestLeagueMatches(teams), {
    path: ['leagueMatches'],
    message: 'Every team must play at least once',
  });

export const tournamentSchema = z.strictObject({
  name: z.string().trim().min(3, 'Enter a name of at least 3 characters').max(80, 'Use 80 characters or fewer'),
  venue: z.string().trim().max(120, 'Use 120 characters or fewer').default(''),
  // A calendar date, so it stays the same in every time zone.
  startsOn: z.iso.date('Enter a valid date').nullable().default(null),
  rules: rulesSchema,
  points: pointsSchema,
  // Left as it is when not sent.
  format: formatSchema.optional(),
});

export const registrationSchema = z.strictObject({ open: z.boolean() });
