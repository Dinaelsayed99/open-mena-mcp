import { defineConfig } from 'vitest/config';

/**
 * Shared vitest configuration for every package in the monorepo.
 * Per-package vitest.config.ts files should look like:
 *
 *   import { mergeConfig } from 'vitest/config';
 *   import shared from '../../vitest.shared';
 *   export default mergeConfig(shared, { test: { name: '<pkg>' } });
 */
export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    // Mock hygiene: every test starts clean so suites stay order-independent.
    mockReset: true,
    restoreMocks: true,
    unstubGlobals: true,
    // CI must pass without live API keys: never hit the network in unit tests.
    // Use test/http-mock.ts to stub fetch for any HTTP-dependent code path.
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      exclude: ['**/node_modules/**', '**/dist/**', '**/*.test.ts', '**/test/**'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
    testTimeout: 10_000,
    hookTimeout: 10_000,
  },
});
