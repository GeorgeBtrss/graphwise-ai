import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const sharedEntry = fileURLToPath(
  new URL("../packages/shared/src/index.ts", import.meta.url),
);

export default defineConfig({
  resolve: {
    alias: {
      // Tests import the TypeScript source. The API runs the compiled files.
      "@graphwise/shared": sharedEntry,
    },
  },
  test: {
    include: [
      "packages/shared/src/**/*.test.ts",
      "server/src/**/*.test.ts",
      "client/src/**/*.test.ts",
      "tests/**/*.test.ts",
    ],
  },
});
