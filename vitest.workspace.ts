import { defineWorkspace } from "vitest/config";

/**
 * Root vitest workspace for the open-mena-mcp monorepo.
 *
 * Every package under packages/ that ships a vitest config
 * (vitest.config.ts / vitest.config.mts) is picked up automatically.
 * Per-package configs should extend ./vitest.shared.ts so thresholds,
 * coverage and mock hygiene stay uniform across the monorepo.
 */
export default defineWorkspace([
  {
    extends: "./vitest.shared.ts",
    test: {
      name: "core",
      root: "./packages/core",
      include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    },
  },
  {
    extends: "./vitest.shared.ts",
    test: {
      name: "cli",
      root: "./packages/cli",
      include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    },
  },
  // Future MCP server packages (Phase 2+: arabic-tools, aladhan, moyasar, bosta)
  // are covered by the glob below as soon as they exist; the explicit entries
  // above keep Phase 1 names stable in CI output.
  "packages/*/vitest.config.{ts,mts}",
]);
