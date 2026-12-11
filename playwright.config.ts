import { defineConfig, devices } from '@playwright/test';
import { DEPLOYMENT_SPECS, DESKTOP_SPEC_IGNORE } from './tests/e2e/support/spec-sets';

/**
 * Smoke + accessibility suite.
 *
 *   cd website && npm run build && npm run test:e2e
 *
 * It runs against `next start` (the production build) so the suite exercises
 * the same output that ships: ISR HTML, optimized images and the CSP headers.
 * `reuseExistingServer` means a dev server already on 3344 is used instead.
 *
 * The mobile projects are scoped to `mobile.spec.ts`: the desktop journeys do
 * not need to run three times, while MobileNav, the onboarding overlay and the
 * event detail dialog get a real phone viewport in Chromium and WebKit.
 */
export default defineConfig({
  testDir: './tests/e2e',
  // The cookie and deliberate-mismatch proofs need their own API flags/builds;
  // keeping them out preserves the default desktop and mobile suite.
  testIgnore: DEPLOYMENT_SPECS,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list']],
  globalTeardown: './tests/e2e/global-teardown.ts',
  use: {
    // Matches NEXT_PUBLIC_SITE_URL so canonical/sitemap assertions compare the
    // origin the app actually emits (localhost and 127.0.0.1 are different
    // origins to a URL parser).
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3344',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: DESKTOP_SPEC_IGNORE,
    },
    {
      // The console is served by the API origin, not the Next.js app, so it has
      // its own project. Each case enrolls its own moderator (no shared TOTP
      // step), so running them in one worker is a readability choice, not a
      // race workaround; `mode: 'serial'` is avoided so one failure cannot skip
      // the rest.
      name: 'moderator-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /moderator-console\.spec\.ts/,
      fullyParallel: false,
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
      testMatch: /mobile\.spec\.ts/,
    },
    {
      name: 'mobile-webkit',
      use: { ...devices['iPhone 13'] },
      testMatch: /mobile\.spec\.ts/,
    },
  ],
  webServer: {
    command: 'npx next start -H 127.0.0.1 -p 3344',
    url: 'http://127.0.0.1:3344',
    reuseExistingServer: true,
    env: { USERFLOW_DOC: '1' },
    timeout: 120_000,
  },
});
