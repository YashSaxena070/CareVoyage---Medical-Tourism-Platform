import { defineConfig, devices } from "@playwright/test";

/**
 * The tests use a running system with the demo data (see README.md, "Tests").
 * E2E_URL is its address. E2E_BROWSER=msedge or chrome uses a browser that is already installed.
 */
export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.E2E_URL ?? "http://localhost:3000",
    channel: process.env.E2E_BROWSER || undefined,
    locale: "en-GB",
    timezoneId: "Europe/London",
    // Texts that fly in would only make these tests slower. The motion has its own tests in motion.spec.ts
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
