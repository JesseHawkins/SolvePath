import { defineConfig } from "vitest/config";

// Makes the moves for the multi-cube pictures (npm run mosaics:make). Slow, so not a unit test.
export default defineConfig({
  test: {
    root: import.meta.dirname,
    include: ["**/*.make.ts"],
    testTimeout: 600_000,
  },
});
