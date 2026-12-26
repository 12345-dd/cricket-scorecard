import { describe, expect, it } from 'vitest';
import { healthSchema } from '@cricket/shared';

describe('healthSchema', () => {
  it('accepts a healthy response', () => {
    const health = { status: 'ok', database: 'connected', uptimeSeconds: 12 };
    expect(healthSchema.parse(health)).toEqual(health);
  });

  it('rejects an unknown database state', () => {
    const result = healthSchema.safeParse({ status: 'ok', database: 'asleep', uptimeSeconds: 12 });
    expect(result.success).toBe(false);
  });
});
