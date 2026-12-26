import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Password hashing is slow by design, and tests share the CPU.
    testTimeout: 20_000,
    include: ['client/tests/**/*.test.js', 'shared/tests/**/*.test.js', 'server/tests/**/*.test.js'],
  },
});
