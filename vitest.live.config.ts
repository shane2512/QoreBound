import { defineConfig } from "vitest/config";

/**
 * Live integration config: READ-ONLY tests against the real Diana testnet.
 * Never included in `pnpm test` or CI. Run explicitly with `pnpm test:live`.
 */
export default defineConfig({
  test: {
    include: ["tests/integration/**/*.test.ts"],
    environment: "node",
    testTimeout: 45000,
    hookTimeout: 45000,
  },
});
