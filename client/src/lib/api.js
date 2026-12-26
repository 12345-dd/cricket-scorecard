import { healthSchema } from '@cricket/shared';

export async function fetchHealth({ signal } = {}) {
  const response = await fetch('/api/health', { signal });
  // A 503 still carries a valid body saying what is down.
  return healthSchema.parse(await response.json());
}
