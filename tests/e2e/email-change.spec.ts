import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';
import { emailChangeLinks } from './support/mailbox';

/**
 * The settings form must reach the real two-sided endpoint: reject an invalid
 * address without a request, send one link to each inbox, and swap the email
 * only after both links are opened. The old session dies with the swap.
 */
test('changing the account email from settings needs both inboxes', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);

  const started = Date.now();
  const member = await register(request, 'Email change journey', {
    city: 'Stockholm',
  });
  const newEmail = `pw.changed.${Date.now()}${Math.random().toString(36).slice(2, 7)}@example.test`;

  try {
    await useSession(page, member);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    await page.getByRole('button', { name: 'Change email' }).click();

    const dialog = page.getByRole('dialog', { name: 'Change email address' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(member.user.email)).toBeVisible();

    // Local validation: an invalid address never reaches the API.
    await dialog.getByLabel('New email address').fill('not-an-email');
    await dialog.getByLabel('Current password').fill(PASSWORD);
    await dialog.getByRole('button', { name: 'Send confirmation links' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Enter a valid email address.');
    await expect(
      dialog.getByRole('button', { name: 'Send confirmation links' })
    ).toBeEnabled();

    // The API confirms the request by mail; the UI stays neutral about whether
    // the address is available so it cannot reveal another account.
    await dialog.getByLabel('New email address').fill(newEmail);
    await dialog.getByRole('button', { name: 'Send confirmation links' }).click();
    const pending = dialog.getByRole('status');
    await expect(pending).toContainText('Check both inboxes');
    await expect(pending).toContainText(
      'one confirmation link was sent to each address'
    );

    const [oldLink, newLink] = await emailChangeLinks(
      member.user.email,
      newEmail,
      started
    );
    expect(oldLink, 'the current address receives a confirmation link').toBeTruthy();
    expect(newLink, 'the new address receives a confirmation link').toBeTruthy();

    const linkPath = (link: string) => {
      const parsed = new URL(link, 'http://localhost:3344');
      return `/en/auth/email-change${parsed.search}`;
    };

    // One confirmed side keeps the old address and changes nothing.
    await page.goto(linkPath(oldLink!));
    await expect(page.getByText(/One side is confirmed/)).toBeVisible({
      timeout: 10_000,
    });

    // The second side swaps the address and revokes every session.
    await page.goto(linkPath(newLink!));
    await expect(
      page.getByText(/The account email changed and every session was signed out/)
    ).toBeVisible({ timeout: 10_000 });

    // A used one-time token cannot be replayed.
    await page.goto(linkPath(oldLink!));
    await expect(
      page.getByText(/This link is invalid, expired, or has already been used/)
    ).toBeVisible({ timeout: 10_000 });

    const login = await request.post(`${API}/auth/login`, {
      data: { email: newEmail, password: PASSWORD },
    });
    expect(login.status(), 'the new address and password sign in').toBe(200);
    const newToken = (await login.json()).data.token as string;

    const oldSession = await request.get(`${API}/users/me`, {
      headers: bearer(member),
    });
    expect(oldSession.status(), 'the old session is revoked').toBe(401);

    const me = await request.get(`${API}/users/me`, {
      headers: { authorization: `Bearer ${newToken}` },
    });
    expect(me.status()).toBe(200);
    expect((await me.json()).data.email).toBe(newEmail);
  } finally {
    // A completed change kills the old token. Try the new address first, then
    // the old one, so cleanup also works when an assertion fails mid-swap.
    for (const email of [newEmail, member.user.email]) {
      const login = await request.post(`${API}/auth/login`, {
        data: { email, password: PASSWORD },
      });
      if (!login.ok()) continue;
      const token = (await login.json()).data.token as string;
      const deleted = await request.delete(`${API}/users/me`, {
        headers: { authorization: `Bearer ${token}` },
        data: { password: PASSWORD, lang: 'en' },
      });
      if (deleted.ok()) break;
    }
  }
});
