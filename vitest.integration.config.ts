import path from "node:path";
import { defineConfig } from "vitest/config";

/**
 * Integration test config.
 *
 * These tests drive the real Worker entrypoint inside Node and inject a
 * `node:sqlite`-backed D1 shim as the `DB` binding. The official
 * `@cloudflare/vitest-plugin` pool cannot start `workerd` on this Windows
 * machine, so the Node pool is used instead.
 *
 * Run with: pnpm exec vitest run --config vitest.integration.config.ts
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    environment: "node",
    testTimeout: 20_000,
    hookTimeout: 20_000,
    pool: "forks",
  },
});
