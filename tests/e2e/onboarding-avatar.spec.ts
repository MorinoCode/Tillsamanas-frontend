import { expect, test } from '@playwright/test';
import { AVATAR_PRESETS } from '../../lib/avatars';
import { API, PASSWORD } from './support/accounts';

test('onboarding saves the chosen preset avatar and the profile shows it', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const email = `pw.avatar.${stamp}@example.test`;
  let token: string | null = null;

  try {
    await page.goto('/en');
    await page.getByRole('button', { name: 'Sign In' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Create account' }).click();
    await dialog.getByLabel(/full name/i).fill('Avatar Onboarding');
    await dialog.getByLabel(/^age$/i).fill('29');
    await dialog.getByLabel(/e-?mail/i).fill(email);
    await dialog.getByLabel(/^password$/i).fill(PASSWORD);
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button', { name: 'Create account' }).last().click();

    const onboarding = page.getByRole('heading', {
      name: 'Complete Your Profile',
      exact: true,
    });
    await expect(onboarding).toBeVisible({ timeout: 10_000 });
    const panel = page.locator('div.fixed.inset-0').filter({ has: onboarding }).first();
    await panel.locator('select').selectOption('Stockholm');
    await panel.getByRole('button', { name: 'Coffee / Fika' }).click();
    await panel.getByRole('button', { name: 'Next' }).click();
    await panel.getByRole('button', { name: 'Choose profile picture 1' }).click();
    await panel.getByRole('button', { name: 'Next' }).click();
    await panel.getByRole('button', { name: 'Done & Get Started' }).click();
    await expect(onboarding).toBeHidden({ timeout: 10_000 });

    token = await page.evaluate(() => window.localStorage.getItem('tills_token'));
    expect(token, 'the browser keeps the new session').toBeTruthy();
    const me = await request.get(`${API}/users/me`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(me.status()).toBe(200);
    expect((await me.json()).data.avatarUrl).toBe(AVATAR_PRESETS[0]);

    await page.goto('/en/profile');
    await expect(
      page.locator('#main-content img[src*="photo-1534528741775-53994a69daeb"]')
    ).toBeVisible();
  } finally {
    if (token) {
      await request.delete(`${API}/users/me`, {
        headers: { authorization: `Bearer ${token}` },
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
