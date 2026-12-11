import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';
import { verificationLink } from './support/mailbox';

/**
 * The API verifies the token, but before this fix the signed-in tab kept
 * `currentUser.isVerified: false` until a full reload. This reads the real
 * file-transport email, opens the same link, and then checks the profile
 * through client navigation (a reload would hide the stale-context bug).
 */
test('opening the real verification email updates the signed-in profile immediately', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);

  const started = Date.now();
  const member = await register(request, 'Verified journey', { city: 'Stockholm' });
  let emailLink: string | null = null;

  try {
    emailLink = await verificationLink(member.user.email, started);
    expect(emailLink, 'the verification email contains its link').toBeTruthy();

    const link = new URL(emailLink!, 'http://localhost:3344');
    // Keep the one-time token but render the English route.
    const verifyPath = `/en/auth/verify${link.search}`;
    await useSession(page, member);
    await page.goto(verifyPath);
    await expect(page.getByText(/Your email is confirmed/)).toBeVisible({ timeout: 10_000 });

    await page.getByRole('button', { name: /Account menu/ }).click();
    await page.getByRole('link', { name: 'Profile' }).click();
    await expect(page.getByRole('heading', { name: 'My Profile' })).toBeVisible();
    await expect(page.getByText('Email confirmed')).toBeVisible();
    await expect(page.getByText('Your email is not confirmed yet')).toHaveCount(0);

    // Windows can reset one keep-alive socket while the parallel suite opens
    // many local connections. Poll the same read; the assertion does not move.
    await expect
      .poll(
        async () => {
          const me = await request
            .get(`${API}/users/me`, { headers: bearer(member) })
            .catch(() => null);
          return me?.status() === 200 && (await me.json()).data.isVerified === true;
        },
        { timeout: 5_000, intervals: [100, 250, 500] }
      )
      .toBe(true);
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});
