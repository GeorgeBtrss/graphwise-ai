import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5173", headless: true },
  webServer: [
    {
      command: "pnpm --filter @graphwise/server start",
      url: "http://127.0.0.1:3001/health",
      reuseExistingServer: false,
    },
    {
      command: "pnpm --filter @graphwise/client dev --host 127.0.0.1",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
    },
  ],
});
