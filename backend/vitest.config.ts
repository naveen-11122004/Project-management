import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    globalSetup: ['tests/global-setup.ts'],
    // Tests share one PostgreSQL test database, so files must not run in parallel.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
