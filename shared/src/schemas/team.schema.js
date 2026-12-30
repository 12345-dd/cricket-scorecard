import { z } from 'zod';
import { MAX_SQUAD, nameKey, PLAYER_ROLE, TEAM_STATUS } from '../squad.js';

const playerName = z.string().trim().min(2, 'Player names need at least 2 characters').max(60, 'Player names can have up to 60 characters');

const role = z.enum(PLAYER_ROLE).nullable();

// A name alone is enough.
const newPlayer = z.preprocess(
  (player) => (typeof player === 'string' ? { name: player } : player),
  z.strictObject({ name: playerName, role: role.default(null), isCaptain: z.boolean().default(false) }),
);

const squad = z
  .array(newPlayer)
  .max(MAX_SQUAD, `A squad can have up to ${MAX_SQUAD} players`)
  .superRefine((players, context) => {
    const seen = new Set();
    for (const { name } of players) {
      if (seen.has(nameKey(name))) {
        context.addIssue({ code: 'custom', message: `${name} is listed twice. Add an initial to tell them apart` });
      }
      seen.add(nameKey(name));
    }
    if (players.filter(({ isCaptain }) => isCaptain).length > 1) context.addIssue({ code: 'custom', message: 'A team has one captain' });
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
export const newTeamSchema = z.strictObject({
  ...teamDetails,
  players: squad.default([]),
  // Set when the organizer adding the team plays in it. Their name comes from their account.
  me: z.strictObject({ role, isCaptain: z.boolean() }).nullable().default(null),
}).refine(({ me, players }) => !me?.isCaptain || !players.some(({ isCaptain }) => isCaptain), { path: ['players'], message: 'A team has one captain' });
export const teamRegistrationSchema = z.strictObject({
  ...teamDetails,
  players: squad.default([]),
  captainPlays: z.boolean().default(true),
  // What the person entering the team does, if they play.
  captainRole: role.default(null),
});
export const addPlayersSchema = z.strictObject({
  players: squad.min(1, 'Enter at least one name'),
});
// The captain is separate from the role: a keeper or a bowler can lead the side.
export const playerDetailsSchema = z.strictObject({
  role,
  isCaptain: z.boolean(),
});
export const teamStatusSchema = z.strictObject({
  status: z.enum([TEAM_STATUS.APPROVED, TEAM_STATUS.REJECTED]),
});
