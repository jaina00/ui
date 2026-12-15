import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL: "http://localhost:3001",
  },
  webServer: {
    command: "pnpm dev",
    env: { INCOME_TAX_DASHBOARD_SOURCE: "real" },
    url: "http://localhost:3001",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
