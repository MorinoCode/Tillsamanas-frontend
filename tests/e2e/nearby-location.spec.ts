import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

/**
 * Nearby is a truth claim, not decoration. Two members who chose the same
 * controlled city have the same centre coordinates (distance 0); the UI must
 * say "Same city", never "0 km away". A member who has not chosen a city has
 * no coordinates, so the UI must hide distance entirely and ask for a city.
 *
 * These tests use the real production build and the real nearby endpoint,
 * with the API's reserved @example.test accounts so global teardown can clean
 * them up without touching a real member.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';
const PASSWORD = 'Playwright-pass1!';

interface Session {
  name: string;
  token: string;
  refreshToken: string;
}

async function register(
  request: APIRequestContext,
  label: string,
  city?: string
): Promise<Session> {
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const name = `PW ${label} ${stamp}`;
  let response;
  try {
    response = await request.post(`${API}/auth/register`, {
      data: {
        email: `pw.nearby.${label.toLowerCase()}.${stamp}@example.test`,
        password: PASSWORD,
        name,
        age: 31,
        ...(city ? { city } : {}),
        lang: 'en',
        acceptGuidelines: true,
      },
    });
  } catch {
    test.skip(true, 'API is not running; start the backend to test nearby labels');
    throw new Error('unreachable');
  }
  test.skip(response.status() !== 201, `API registration failed (${response.status()})`);
  const payload = (await response.json()).data as {
    token: string;
    refreshToken: string;
  };
  return { name, token: payload.token, refreshToken: payload.refreshToken };
}

async function useSession(page: Page, session: Session): Promise<void> {
  await page.addInitScript(
    ([access, refresh]) => {
      window.localStorage.setItem('tills_token', access);
      window.localStorage.setItem('tills_refresh', refresh);
    },
    [session.token, session.refreshToken]
  );
}

test('same-city members are labelled "Same city" on the card and profile, never 0 km away', async ({
  page,
  request,
}) => {
  const viewer = await register(request, 'Viewer', 'Stockholm');
  const neighbour = await register(request, 'Neighbour', 'Stockholm');
  await useSession(page, viewer);

  const nearbyResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/users/nearby') &&
      response.request().method() === 'GET',
    { timeout: 15_000 }
  );
  await page.goto('/en/nearby');
  const response = await nearbyResponse;
  const payload = await response.json();
  expect(payload.locationUnknown).toBe(false);
  const neighbourRow = (
    payload.data as Array<{ name: string; distanceKm: number }>
  ).find((row) => row.name === neighbour.name);
  expect(neighbourRow).toBeTruthy();
  expect(neighbourRow?.distanceKm).toBe(0);

  const card = page.getByTestId('nearby-card').filter({ hasText: neighbour.name }).first();
  await expect(card).toBeVisible();
  await expect(card).toContainText('Same city');
  await expect(card).not.toContainText('0 km');
  await expect(card).not.toContainText('away');

  // The list card and the profile modal must agree. The modal used to print
  // "Stockholm · 0 km away" even after the card was fixed.
  await card.getByRole('button').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(neighbour.name);
  await expect(dialog).toContainText('Same city');
  await expect(dialog).not.toContainText('0 km');
  await expect(dialog).not.toContainText('away');
});

test('a member without coordinates gets the unknown-location state and no distance', async ({
  page,
  request,
}) => {
  const viewer = await register(request, 'Unknown');
  await useSession(page, viewer);

  const nearbyResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/users/nearby') &&
      response.request().method() === 'GET',
    { timeout: 15_000 }
  );
  await page.goto('/en/nearby');
  const response = await nearbyResponse;
  const payload = await response.json();
  expect(payload.locationUnknown).toBe(true);
  expect(payload.data).toEqual([]);

  await expect(page.getByText(/Your city is not set yet/)).toBeVisible();
  await expect(page.getByText('Same city')).toHaveCount(0);
  await expect(page.getByText(/0 km away/)).toHaveCount(0);
});
