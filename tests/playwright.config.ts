import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  testDir: "./e2e",
  outputDir: fileURLToPath(new URL("../test-results", import.meta.url)),
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5173", headless: true },
  webServer: [
    {
      cwd: root,
      command: "pnpm --filter @graphwise/server start",
      url: "http://127.0.0.1:3001/health",
      reuseExistingServer: false,
    },
    {
      cwd: root,
      command: "pnpm --filter @graphwise/client dev --host 127.0.0.1",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
    },
  ],
});
