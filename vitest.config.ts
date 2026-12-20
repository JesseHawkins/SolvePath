import { defineConfig } from "vitest/config";

// One test run covers every workspace. Each folder below is its own project.
export default defineConfig({
  test: {
    projects: ["config", "packages/*", "apps/web", "tools"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary", "lcov"],
      include: ["packages/*/src/**/*.{ts,tsx}", "apps/web/src/**/*.{ts,tsx}", "tools/**/*.ts"],
      exclude: ["**/*.test.*", "**/*.d.ts", "**/synthetic/**"],
    },
  },
});
