import { expect, test } from '@playwright/test';

/**
 * Registering from the landing-page dialog used to skip onboarding: only the
 * full register page rendered the city/interests/photo steps. The provider now
 * owns that overlay, so a dialog sign-up must land in the same flow.
 */
test('registering from the sign-in dialog opens onboarding', async ({ page, request }) => {
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;

  // Skip early in the web-only job where no API is available (CI runs it live).
  let health;
  try {
    health = await request.get(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1'}/events?limit=1`
    );
  } catch {
    test.skip(true, 'API is not running; start the backend to test registration');
    return;
  }
  test.skip(health.status() !== 200, 'API is not running; start the backend to test registration');

  await page.goto('/en');
  await page.getByRole('button', { name: 'Sign In' }).first().click();

  // The dialog's accessible name changes with the tab, so keep an unnamed
  // locator for the panel itself.
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Create account' }).click();

  await dialog.getByLabel(/e-?mail/i).fill(`pw.modal.${stamp}@example.test`);
  await dialog.getByLabel(/^password$/i).fill('Playwright-pass1!');
  await dialog.getByRole('checkbox').check();

  await dialog.getByRole('button', { name: 'Create account' }).last().click();

  // The overlay is mounted at the provider, above every page.
  const onboarding = page.getByRole('heading', { name: 'Complete Your Profile', exact: true });
  await expect(onboarding).toBeVisible({ timeout: 10000 });

  // A refresh used to wipe the React-only overlay flag and leave the account
  // half-onboarded. The persisted city is the source of truth now.
  await page.reload();
  await expect(onboarding).toBeVisible({ timeout: 10000 });

  // Scope every control to the overlay. The events page underneath also has a
  // city <select>; an unscoped `.first()` silently chose that filter and left
  // onboarding's own city empty, so Next stayed disabled.
  const onboardingPanel = page
    .locator('div.fixed.inset-0')
    .filter({ has: onboarding })
    .first();

  // Finishing without a photo must work: the app keeps the neutral placeholder
  // instead of assigning a stock portrait to a real member.
  await onboardingPanel.getByLabel(/full name/i).fill('Modal Onboarding');
  await onboardingPanel.getByLabel(/^age$/i).fill('29');
  await onboardingPanel.locator('select').selectOption('Stockholm');
  await onboardingPanel.getByRole('button', { name: 'Coffee / Fika' }).click();
  await onboardingPanel.getByRole('button', { name: 'Next' }).click();
  await onboardingPanel.getByRole('button', { name: 'Next' }).click();
  await onboardingPanel.getByRole('button', { name: 'Done & Get Started' }).click();
  await expect(onboarding).toBeHidden({ timeout: 10000 });

  // The nearby snapshot captured at registration said "city unknown". Finish the
  // journey without a full reload to prove the radar was refreshed in context.
  await page.locator('a[href="/en/nearby"]').first().click();
  await expect(page.getByRole('heading', { name: 'Iranians near you', level: 1 })).toBeVisible();
  await expect(page.getByText(/Your city is not set yet/)).toHaveCount(0);
});
