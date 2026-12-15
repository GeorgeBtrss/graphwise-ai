import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import {
  authProofBaseUrl,
  authProofOrigin,
} from "../packages/shared/src/authProof";

const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  testDir: ".",
  testMatch: "auth-proof.spec.ts",
  outputDir: "../test-results/auth-proof",
  workers: 1,
  use: { baseURL: authProofOrigin, headless: true },
  webServer: [
    {
      cwd: root,
      command: "node server/dist/auth/proof.js",
      url: "http://127.0.0.1:3401/health",
      reuseExistingServer: true,
      env: { NODE_ENV: "test", AUTH_PROOF_BASE_URL: authProofBaseUrl },
    },
    {
      cwd: root,
      command:
        "pnpm --filter @graphwise/client exec vite --config auth-proof.vite.config.ts",
      url: `${authProofOrigin}/auth-proof.html`,
      reuseExistingServer: true,
    },
  ],
});
