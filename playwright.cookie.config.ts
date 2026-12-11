import { defineConfig, devices } from '@playwright/test';
import {
  COOKIE_MATRIX_MODE,
  WEB_ORIGIN,
  WEB_PORT,
  isTlsMode,
} from './tests/e2e/support/cookie-matrix';
import { COOKIE_SPECS } from './tests/e2e/support/spec-sets';

/**
 * Cookie lifecycle matrix.
 *
 * `http` mode is the CI path: Chromium only, with the normal HTTP build.
 * `tls` mode is the WebKit release proof: the entrypoint generates a local
 * certificate, starts the two proxies, builds the web app against
 * https://localhost:4443/api/v1, and runs this config for both engines.
 *
 * The shell entrypoint is scripts/run-deployment-browser-proofs.sh. The default
 * suite excludes these specs.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  globalTeardown: './tests/e2e/global-teardown.ts',
  use: {
    baseURL: WEB_ORIGIN,
    trace: 'retain-on-failure',
    // WebKit does not send a Secure cookie over http://localhost, while
    // Chromium makes a localhost exception. TLS mode uses a local certificate
    // so both engines exercise the real Secure/Strict cookie.
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: 'cookie-chromium',
      use: { ...devices['Pixel 7'] },
      testMatch: COOKIE_SPECS,
    },
    ...(isTlsMode
      ? [
          {
            name: 'cookie-webkit',
            use: { ...devices['iPhone 13'] },
            testMatch: COOKIE_SPECS,
          },
        ]
      : []),
  ],
  // TLS mode is started by the shell entrypoint with the HTTPS build. It must
  // not let Playwright start a plain HTTP server on the same port.
  webServer: isTlsMode
    ? undefined
    : {
        command: `npx next start -H 127.0.0.1 -p ${WEB_PORT}`,
        url: `http://127.0.0.1:${WEB_PORT}`,
        reuseExistingServer: true,
        timeout: 120_000,
      },
  metadata: { cookieMatrixMode: COOKIE_MATRIX_MODE },
});
