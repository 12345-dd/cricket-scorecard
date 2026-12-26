import { z } from 'zod';

export const healthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  database: z.enum(['connected', 'connecting', 'disconnected']),
  uptimeSeconds: z.number().int().nonnegative(),
});
