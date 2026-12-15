import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  testDir: "./e2e",
  outputDir: fileURLToPath(new URL("../test-results", import.meta.url)),
  workers: 1,
  use: { baseURL: "http://localhost:5173", headless: true },
  webServer: [
    {
      cwd: root,
      command: "node tests/auth-fixture.mjs",
      url: "http://localhost:3501/health",
      reuseExistingServer: false,
    },
    {
      cwd: root,
      command: "pnpm --filter @graphwise/server start",
      url: "http://127.0.0.1:3001/health",
      reuseExistingServer: false,
      env: {
        AUTH_BASE_URL: "http://localhost:3501/auth",
        APP_ORIGIN: "http://localhost:5173",
        AUTH_COOKIE_SECRET: "isolated-test-secret-at-least-32-characters",
      },
    },
    {
      cwd: root,
      command: "pnpm --filter @graphwise/client dev --host 127.0.0.1",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
    },
  ],
});
