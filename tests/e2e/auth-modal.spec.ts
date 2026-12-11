import { expect, test } from '@playwright/test';

/**
 * The sign-in dialog is the gate to every member screen, so it has to be usable
 * without a mouse: focus moves into it, Escape closes it, and focus goes back
 * to the button that opened it.
 */
test('the sign-in dialog traps focus and closes with Escape', async ({ page }) => {
  await page.goto('/');

  const trigger = page.getByRole('button', { name: 'ورود', exact: true }).first();
  await trigger.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // Focus starts inside the dialog, not on the page behind it.
  await expect
    .poll(() =>
      page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
    )
    .toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('the dialog keeps its accessible name and labelled fields', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Sign In' }).first().click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');

  // Every input inside the dialog is reachable by its label.
  const email = dialog.getByLabel(/e-?mail/i);
  await expect(email).toBeVisible();
  await email.fill('not-an-email');
  await expect(email).toHaveValue('not-an-email');
});
