import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Password hashing is slow on a busy machine.
    testTimeout: 15_000,
    globalSetup: "./test/global-setup.ts",
    setupFiles: "./test/env.ts",
    // Test files share one database.
    fileParallelism: false,
  },
});
