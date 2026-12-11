import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register } from './support/accounts';

test('a login redirect to the same auth screen falls back to events', async ({ page, request }) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Redirect member', { city: 'Stockholm' });

  try {
    await page.goto('/en/auth/login?redirect=%2Fen%2Fauth%2Flogin');
    await page.locator('#login-email').fill(member.user.email);
    await page.locator('#login-password').fill(PASSWORD);
    await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/events/, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible();
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});

test('a reset link without a token is rejected before the form', async ({ page }) => {
  await page.goto('/en/auth/reset');
  await expect(page.getByText(/This link is invalid/)).toBeVisible();
  await expect(page.getByLabel('New password')).toHaveCount(0);
});

test('registering an existing email shows the duplicate-email reason', async ({ page, request }) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Duplicate member', { city: 'Stockholm' });

  try {
    await page.goto('/en/auth/register');
    await page.locator('#register-email').fill(member.user.email);
    await page.locator('#register-password').fill(PASSWORD);
    await page.locator('#register-name').fill('Duplicate Browser');
    await page.locator('#register-age').fill('30');
    await page.getByRole('checkbox').check();
    const response = page.waitForResponse(
      (item) =>
        item.request().method() === 'POST' &&
        new URL(item.url()).pathname === '/api/v1/auth/register'
    );
    await page.locator('form').getByRole('button', { name: /Create Account|Create account/i }).click();
    expect((await response).status()).toBe(409);
    await expect(
      page.getByText('An account with this email already exists. Sign in instead.')
    ).toBeVisible();
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});

test('an invalid verification token shows the invalid-link state', async ({ page }) => {
  await page.goto('/en/auth/verify?token=not-a-real-token');
  await expect(page.getByText(/This link is invalid|invalid, expired/i)).toBeVisible();
});
