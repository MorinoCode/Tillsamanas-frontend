import { defineConfig, devices } from '@playwright/test';

/**
 * Runs only the deliberate deployment-mismatch proof.
 *
 * The web server (built with NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT) and the API are
 * started by the verification command, because each direction needs a different
 * API flag. No global setup/login fixture is required: the app must block before
 * any credential is attempted.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3344',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mismatch-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /auth-mismatch\.spec\.ts/,
    },
  ],
});
