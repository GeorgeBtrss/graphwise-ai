import { defineConfig } from "@playwright/test";
import config from "./playwright.config";

export default defineConfig({
  ...config,
  webServer: undefined,
  use: { ...config.use, baseURL: "http://localhost:3301" },
});
