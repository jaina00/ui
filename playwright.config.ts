import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL: "http://127.0.0.1:3101",
  },
  webServer: {
    command: "pnpm exec next start --port 3101 --hostname 127.0.0.1",
    env: { INCOME_TAX_DASHBOARD_SOURCE: "real" },
    url: "http://127.0.0.1:3101",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
