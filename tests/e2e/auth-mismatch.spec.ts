import { expect, test } from '@playwright/test';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(
  /\/$/,
  ''
);

/**
 * Deliberate mismatch proof for the deployment matrix.
 *
 * Run with a web build that asserts a transport the running API does not use
 * (`NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT`). The app must refuse to guess a
 * transport: a persistent deployment banner appears and no refresh cookie is
 * created. The default suite excludes this file; it is run explicitly for each
 * direction (API-on/web-body and API-off/web-cookie).
 */
test('a mismatched web build blocks sign-in with a deployment banner', async ({
  page,
  context,
  request,
}) => {
  // The mismatch matrix must still prove the API's credentialed-CORS side:
  // a cookie-on API advertises credentials, a body API does not. The banner
  // assertion below proves this run is the opposite of the web build.
  const capability = await request.get(`${API_BASE}/auth/capabilities`);
  expect(capability.ok()).toBe(true);
  const capabilityData = (await capability.json()).data;
  expect(['cookie', 'body']).toContain(capabilityData.refreshTransport);
  expect(capabilityData.cors.credentials).toBe(
    capabilityData.refreshTransport === 'cookie'
  );

  await page.goto('/en/auth/login');

  const banner = page.getByTestId('auth-transport-error');
  await expect(banner).toBeVisible({ timeout: 15_000 });
  await expect(banner).toContainText(/expects (body|cookie) refresh/);
  await expect(banner).toContainText(/mismatched/i);

  // Sign-in is not attempted and no refresh credential was established.
  await expect(
    page.locator('#main-content').getByRole('button', { name: 'Sign In', exact: true })
  ).toBeVisible();
  const cookies = await context.cookies(`${API_BASE}/auth/refresh`);
  expect(cookies.some((cookie) => cookie.name === 'tills_refresh')).toBe(false);

  const storage = await page.evaluate(() => ({
    local: Object.fromEntries(Object.entries(localStorage)),
    session: Object.fromEntries(Object.entries(sessionStorage)),
  }));
  expect(storage.local.tills_refresh).toBeUndefined();
  expect(storage.session.tills_refresh).toBeUndefined();
});
