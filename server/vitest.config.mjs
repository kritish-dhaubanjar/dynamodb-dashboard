import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    globalSetup: ["./tests/helpers/build.js"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
