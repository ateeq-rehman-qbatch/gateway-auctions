import { defineConfig } from "@playwright/test";

/**
 * Runs against an already-running stack (`docker compose up`), because the flow needs the
 * API, Celery worker and beat. The backend must allow 1-minute auctions
 * (AUCTION_MIN_DURATION_MINUTES=1, the .env.example default).
 * PW_CHANNEL=chrome reuses an installed Chrome instead of `npx playwright install chromium`.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 9 * 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    channel: process.env.PW_CHANNEL || undefined,
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
  },
});
