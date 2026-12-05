import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@open-mena-mcp/core": new URL("../core/src/index.ts", import.meta.url).pathname,
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
