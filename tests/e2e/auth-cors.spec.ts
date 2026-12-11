import { expect, test } from '@playwright/test';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(
  /\/$/,
  ''
);

/**
 * Real-browser credentialed-CORS failure proof.
 *
 * Run with the API in cookie mode but CORS_ORIGIN pointing at a different
 * origin (playwright.cors.config.ts). The capability request is a real
 * cross-origin fetch, so the browser blocks it and the app must show the
 * deployment banner instead of falling back to a guessed transport or a
 * half-broken login.
 */
test('a credentialed-CORS rejection blocks sign-in with a deployment banner', async ({
  page,
  context,
  request,
}) => {
  // Prove the API is actually up first: without this, a stopped API would also
  // produce a failed browser fetch and make the test pass for the wrong reason.
  const capability = await request.get(`${API_BASE}/auth/capabilities`);
  expect(capability.ok()).toBe(true);
  const capabilityBody = await capability.json();
  expect(capabilityBody.data.refreshTransport).toBe('cookie');
  expect(capabilityBody.data.cors.credentials).toBe(true);

  await page.goto('/en/auth/login');

  const banner = page.getByTestId('auth-transport-error');
  await expect(banner).toBeVisible({ timeout: 15_000 });
  await expect(banner).toContainText(/Could not read the API auth capability|credentialed CORS/i);

  // The browser itself refuses the cross-origin capability response.
  const blocked = await page.evaluate(async (url) => {
    try {
      await fetch(url, { credentials: 'include', cache: 'no-store' });
      return false;
    } catch {
      return true;
    }
  }, `${API_BASE}/auth/capabilities`);
  expect(blocked).toBe(true);

  await expect(
    page.locator('#main-content').getByRole('button', { name: 'Sign In', exact: true })
  ).toBeVisible();
  const cookies = await context.cookies(`${API_BASE}/auth/refresh`);
  expect(cookies.some((cookie) => cookie.name === 'tills_refresh')).toBe(false);
});
