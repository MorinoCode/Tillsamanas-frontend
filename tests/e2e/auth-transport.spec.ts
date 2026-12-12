import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register } from './support/accounts';

const ORIGIN = 'http://localhost:3344';

function cors(body: unknown, status = 200) {
  return {
    status,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': ORIGIN,
      'access-control-allow-credentials': 'true',
    },
    body: JSON.stringify(body),
  };
}

test('verification, reset and email-change transport failures show the retry state', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/verify-email', (route) =>
    route.fulfill(cors({ success: false, message: 'unavailable' }, 503))
  );
  await page.goto('/en/auth/verify?token=transport-token');
  await expect(page.getByText('Could not reach the server. Open the link again.')).toBeVisible();

  await page.route('**/api/v1/auth/reset-password', (route) =>
    route.fulfill(cors({ success: false, message: 'unavailable' }, 503))
  );
  await page.goto('/en/auth/reset?token=transport-token');
  await page.getByLabel('New password').fill('longenough');
  await page.getByLabel('Confirm password').fill('longenough');
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByText('Could not save the password. Please try again.')).toBeVisible();

  await page.route('**/api/v1/auth/confirm-email-change', (route) =>
    route.fulfill(cors({ success: false, message: 'unavailable' }, 503))
  );
  await page.goto('/en/auth/email-change?token=transport-token');
  await expect(page.getByText('Could not reach the server. Open the link again.')).toBeVisible();
});

test('the login form distinguishes rate limit, suspension and offline failures', async ({
  page,
}) => {
  const member = { email: 'transport-browser@example.test', password: PASSWORD };
  let mode: 'rate' | 'suspended' | 'offline' = 'rate';
  await page.route('**/api/v1/auth/login', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    if (mode === 'offline') return route.abort('failed');
    if (mode === 'suspended') {
      return route.fulfill(
        cors({
          success: false,
          message: 'Account suspended',
          code: 'ACCOUNT_SUSPENDED',
        }, 403)
      );
    }
    return route.fulfill(cors({ success: false, message: 'Too many attempts' }, 429));
  });

  await page.goto('/en/auth/login');
  await page.locator('#login-email').fill(member.email);
  await page.locator('#login-password').fill(member.password);
  const submit = page.locator('form').getByRole('button', { name: 'Sign In', exact: true });

  await submit.click();
  await expect(
    page.locator('div[role="alert"]').filter({ hasText: 'Too many attempts. Try again in a moment.' })
  ).toBeVisible();

  mode = 'suspended';
  await submit.click();
  await expect(
    page
      .locator('div[role="alert"]')
      .filter({
        hasText:
          'This account is suspended. Check the account email for a review link.',
      })
  ).toBeVisible();

  mode = 'offline';
  await submit.click();
  await expect(
    page
      .locator('div[role="alert"]')
      .filter({ hasText: 'Could not reach the server. Check your connection and try again.' })
  ).toBeVisible();
});

test('a protocol-relative login redirect falls back to events instead of leaving the site', async ({
  page,
  request,
}) => {
  const member = await register(request, 'Protocol redirect', { city: 'Stockholm' });
  try {
    await page.goto('/en/auth/login?redirect=%2F%2Fevil.example%2Fsteal');
    await page.locator('#login-email').fill(member.user.email);
    await page.locator('#login-password').fill(PASSWORD);
    await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/events$/, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible();
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});
