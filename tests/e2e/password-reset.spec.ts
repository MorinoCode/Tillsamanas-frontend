import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register } from './support/accounts';
import { resetLink } from './support/mailbox';

/**
 * The forgot-password journey is documented in docs/USERFLOW.md §3.6–3.7 but was
 * only unit-tested. This walks the real path a locked-out member takes: the
 * forgot form, the file-transport email, the reset form, the sign-in with the
 * new password — and the log out that ends a session.
 */
const NEW_PASSWORD = 'Brand-new-pass9!';

test('a member resets a forgotten password from the real email, signs in with it, and logs out', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);

  const started = Date.now();
  const member = await register(request, 'Reset journey', { city: 'Stockholm' });
  let freshToken = member.token;

  try {
    await page.goto('/en/auth/forgot');
    await page.getByLabel('Email Address').fill(member.user.email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    // The app also mounts an sr-only live region with role="status", so match
    // the sentence the panel prints rather than the role.
    await expect(page.getByText(/a reset link is on its way/)).toBeVisible();

    const emailLink = await resetLink(member.user.email, started);
    expect(emailLink, 'the reset email contains its link').toBeTruthy();
    const { search } = new URL(emailLink!, 'http://localhost:3344');

    await page.goto(`/en/auth/reset${search}`);
    await page.getByLabel('New password').fill(NEW_PASSWORD);
    await page.getByLabel('Confirm password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.getByText(/Password saved/)).toBeVisible();

    // The reset revoked every session, so the old access token must be dead.
    const stale = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect(stale.status(), 'the old session is revoked').toBe(401);

    // The old password no longer works...
    const oldPassword = await request.post(`${API}/auth/login`, {
      data: { email: member.user.email, password: PASSWORD },
    });
    expect(oldPassword.status(), 'the old password is rejected').toBe(401);

    // ...and the new one signs in through the real form.
    // The footer link is also named "Sign In"; follow the panel's sign-in CTA.
    await page.locator('a[href="/en/auth/login"]').first().click();
    await page.getByLabel('Email Address').fill(member.user.email);
    await page.getByLabel('Password').fill(NEW_PASSWORD);
    await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/events/, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible();

    // Logging out drops the tokens and returns the guest header.
    await page.getByRole('button', { name: /Account menu/ }).click();
    await page.getByRole('button', { name: 'Log Out' }).click();
    await expect(page.getByRole('button', { name: 'Sign In' }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('button', { name: /Account menu/ })).toHaveCount(0);
    expect(
      await page.evaluate(() => window.localStorage.getItem('tills_token'))
    ).toBeNull();

    // Teardown needs a token minted after the reset revoked the old one.
    const relogin = await request.post(`${API}/auth/login`, {
      data: { email: member.user.email, password: NEW_PASSWORD },
    });
    expect(relogin.status()).toBe(200);
    freshToken = (await relogin.json()).data.token;
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer({ ...member, token: freshToken }),
      data: { password: NEW_PASSWORD, lang: 'en' },
    });
  }
});
