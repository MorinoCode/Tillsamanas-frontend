import { defineConfig, devices } from '@playwright/test';

/**
 * Runs only the real-browser credentialed-CORS rejection proof.
 *
 * The API must be started in cookie mode with CORS_ORIGIN deliberately
 * excluding the web origin; the web build is the normal runtime-capability
 * build. No login fixture is needed because the app must block first.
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
      name: 'cors-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /auth-cors\.spec\.ts/,
    },
  ],
});
