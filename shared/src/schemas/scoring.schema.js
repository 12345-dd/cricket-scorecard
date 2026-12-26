import { z } from 'zod';
import { logEntrySchema } from './event.schema.js';

export const MAX_ENTRIES_AT_ONCE = 50;

// Several at once, so balls scored without a connection can be sent together.
export const addEntriesSchema = z.strictObject({
  entries: z
    .array(
      logEntrySchema.extend({
        // This entry's place in the match log, counting from 1 across both innings.
        seq: z.number().int().min(1),
        innings: z.union([z.literal(1), z.literal(2)]),
      }),
    )
    .min(1)
    .max(MAX_ENTRIES_AT_ONCE),
});
