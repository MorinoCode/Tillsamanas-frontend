import { expect, test } from '@playwright/test';
import { API, register, useSession } from './support/accounts';

test('the notification bell closes on Escape and outside click with focus return', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Bell member', { city: 'Stockholm' });

  try {
    await useSession(page, member);
    await page.goto('/en/events');
    const bell = page.getByRole('button', { name: 'Notifications' });
    await expect(bell).toBeVisible();

    await bell.click();
    await expect(bell).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#notifications-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bell).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#notifications-panel')).toHaveCount(0);
    await expect(bell).toBeFocused();

    await bell.click();
    await expect(page.locator('#notifications-panel')).toBeVisible();
    await page.locator('main').click({ position: { x: 10, y: 10 } });
    await expect(page.locator('#notifications-panel')).toHaveCount(0);
    await expect(bell).toHaveAttribute('aria-expanded', 'false');
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: { authorization: `Bearer ${member.token}` },
      data: { password: 'Playwright-pass1!', lang: 'en' },
    });
  }
});

test('the language switcher keeps the query string', async ({ page }) => {
  await page.goto('/en/auth/login?redirect=%2Fen%2Fnearby');
  const swedish = page.locator('header a[hreflang="sv"]').first();
  await expect(swedish).toBeVisible();
  await swedish.click();
  await expect(page).toHaveURL(/\/sv\/auth\/login\?redirect=/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
});

test('the footer links to the community guidelines', async ({ page }) => {
  await page.goto('/en');
  const link = page.locator('footer a[href="/en/guidelines"]');
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/en\/guidelines$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the localized 404 carries its localized stamp', async ({ page }) => {
  await page.goto('/en/not-a-screen');
  await expect(page.getByText('Tillsamanas · Page not found')).toBeVisible();
  await page.goto('/sv/not-a-screen');
  await expect(page.getByText('Tillsamanas · Sidan hittades inte')).toBeVisible();
});
