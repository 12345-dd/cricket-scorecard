import { z } from 'zod';
import { MAX_SQUAD, nameKey, PLAYER_ROLE, TEAM_STATUS } from '../squad.js';

const playerName = z.string().trim().min(2, 'Player names need at least 2 characters').max(60, 'Player names can have up to 60 characters');

const squad = z
  .array(playerName)
  .max(MAX_SQUAD, `A squad can have up to ${MAX_SQUAD} players`)
  .superRefine((names, context) => {
    const seen = new Set();
    for (const name of names) {
      if (seen.has(nameKey(name))) {
        context.addIssue({ code: 'custom', message: `${name} is listed twice. Add an initial to tell them apart` });
      }
      seen.add(nameKey(name));
    }
  });

const teamDetails = {
  name: z.string().trim().min(2, 'Enter a team name').max(50, 'Use 50 characters or fewer'),
  shortName: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[\p{L}\p{M}\p{N}]{2,4}$/u, 'Use 2 to 4 letters or numbers'),
};

export const teamDetailsSchema = z.strictObject(teamDetails);
export const newTeamSchema = z.strictObject({ ...teamDetails, players: squad.default([]) });
export const teamRegistrationSchema = z.strictObject({
  ...teamDetails,
  players: squad.default([]),
  captainPlays: z.boolean().default(true),
});
export const addPlayersSchema = z.strictObject({
  players: squad.min(1, 'Enter at least one name'),
});
// The captain is separate from the role: a keeper or a bowler can lead the side.
export const playerDetailsSchema = z.strictObject({
  role: z.enum(PLAYER_ROLE).nullable(),
  isCaptain: z.boolean(),
});
export const teamStatusSchema = z.strictObject({
  status: z.enum([TEAM_STATUS.APPROVED, TEAM_STATUS.REJECTED]),
});
