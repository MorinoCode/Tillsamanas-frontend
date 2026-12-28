import { expect, test } from '@playwright/test';
import { API, PASSWORD } from './support/accounts';
import { waitForLoginHydration } from './support/hydration';
import { COOKIE_URL } from './support/cookie-matrix';
import { expectNoAuthStorage } from './support/storage';

/**
 * Cookie-transport browser proof. This spec is excluded from the default suite
 * and is run with playwright.cookie.config.ts against an API with
 * AUTH_REFRESH_COOKIE=1. The web build has no cookie flag: it reads
 * GET /api/v1/auth/capabilities at runtime.
 */
test('sign-in, reload and logout keep member tokens out of web storage', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const email = `pw.cookie.${stamp}@example.test`;
  const name = `PW Cookie ${stamp}`;

  const registered = await request.post(`${API}/auth/register`, {
    data: {
      email,
      password: PASSWORD,
      name,
      age: 30,
      city: 'Stockholm',
      interests: ['Coffee / Fika'],
      lang: 'en',
      acceptGuidelines: true,
    },
  });
  expect(registered.status(), 'register a throwaway member').toBe(201);
  const registeredBody = await registered.json();
  expect(registeredBody.data.refreshToken, 'registration body leaked a refresh token').toBeUndefined();

  await page.goto('/en/auth/login');
  // The authenticated socket must accept the in-memory access token. The app
  // logs only after a successful handshake, so this observes the real socket
  // path rather than just the REST calls.
  const socketConnections: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Socket.IO connected successfully')) {
      socketConnections.push(message.text());
    }
  });
  await waitForLoginHydration(page);
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(PASSWORD);
  const loginResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && response.url().endsWith('/api/v1/auth/login')
  );
  await page
    .locator('#main-content')
    .getByRole('button', { name: 'Sign In', exact: true })
    .click();
  const login = await loginResponse;
  expect(login.status()).toBe(200);
  const loginBody = await login.json();
  expect(loginBody.data.refreshToken, 'login body leaked a refresh token').toBeUndefined();

  await expect(page).toHaveURL(/\/en\/events/, { timeout: 15_000 });
  const profile = page.getByRole('button', { name: new RegExp(name) });
  await expect(profile).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(() => socketConnections.length, { timeout: 15_000 })
    .toBeGreaterThan(0);

  const cookie = (await context.cookies(COOKIE_URL)).find(
    (candidate) => candidate.name === 'tills_refresh'
  );
  expect(cookie, 'the refresh cookie was not set').toBeTruthy();
  expect(cookie!.httpOnly).toBe(true);
  expect(cookie!.secure).toBe(true);
  expect(cookie!.path).toBe('/api/v1/auth');
  // WebKit's cookie jar reports SameSite as None for a Strict cookie on the
  // localhost test origin. The Set-Cookie header is the transport contract, so
  // assert that header instead of one engine's normalised view.
  const refreshHeader =
    (await login.headersArray())
      .filter(
        (header) =>
          header.name.toLowerCase() === 'set-cookie' && header.value.includes('tills_refresh=')
      )
      .map((header) => header.value)[0] ?? '';
  expect(refreshHeader, 'the login response did not set the refresh cookie').toContain(
    'tills_refresh='
  );
  expect(refreshHeader).toMatch(/SameSite=Strict/i);

  await expectNoAuthStorage(page);

  // A full document reload has no in-memory access token: the app must recover
  // the session from the HttpOnly cookie alone.
  await page.reload();
  await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible({
    timeout: 15_000,
  });
  await expect
    .poll(() => socketConnections.length, { timeout: 15_000 })
    .toBeGreaterThan(1);
  await expectNoAuthStorage(page);

  // A second tab shares the HttpOnly cookie and is signed in without storage.
  const second = await context.newPage();
  await second.goto('/en/events');
  await expect(second.getByRole('button', { name: new RegExp(name) })).toBeVisible({
    timeout: 15_000,
  });
  await expectNoAuthStorage(second);

  await page.getByRole('button', { name: new RegExp(name) }).click();
  await page.getByRole('button', { name: 'Log Out', exact: true }).click();
  await expect
    .poll(async () => {
      const cookies = await context.cookies(COOKIE_URL);
      return cookies.some((candidate) => candidate.name === 'tills_refresh');
    })
    .toBe(false);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign In', exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });

  // Logging out one tab cleared the shared cookie, so the other tab cannot
  // restore a session either.
  await second.reload();
  await expect(second.getByRole('button', { name: 'Sign In', exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(second.getByRole('button', { name: new RegExp(name) })).toHaveCount(0);
});
