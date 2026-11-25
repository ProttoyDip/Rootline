import { defineConfig } from "@playwright/test";

/**
 * End-to-end journeys against a running local stack (API on :8000, web on :3000, freshly seeded).
 * Uses the installed Microsoft Edge so no browser download is needed. Set E2E_PASSWORD to the seed password.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    channel: "msedge",
    viewport: { width: 390, height: 844 },
    locale: "en-US",
    timezoneId: "America/New_York",
  },
});
