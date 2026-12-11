import { expect, test } from '@playwright/test';
import { AVATAR_PRESETS } from '../../lib/avatars';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';
import { verifyHost } from './verify-host';

/**
 * Profile branches that were only unit-covered: the resend status for an
 * unverified and an already-verified account, the saved events count, and the
 * shared preset avatar. Each assertion reads the browser and the API outcome.
 */
test('profile resend reports a fresh link and an already-verified account', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const member = await register(request, 'Profile resend', { city: 'Stockholm' });

  try {
    await useSession(page, member);
    await page.goto('/en/profile');
    await expect(
      page.getByRole('heading', { name: 'Your email is not confirmed yet' })
    ).toBeVisible();

    const first = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/resend-verification'
    );
    await page.getByRole('button', { name: 'Resend verification email' }).click();
    expect((await first).status(), 'the unverified resend is accepted').toBe(200);
    await expect(
      page.getByText('If the account has an unconfirmed email, a fresh link has been sent.')
    ).toBeVisible();

    // Verify out of band, without reloading the stale profile. The next click
    // must take the already-verified branch, not report a false failure.
    expect(await verifyHost(request, member.token), 'the member is verified').toBe(true);

    const second = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/resend-verification'
    );
    await page.getByRole('button', { name: 'Resend verification email' }).click();
    const answer = await second;
    expect(answer.status(), 'the already-verified resend is accepted').toBe(200);
    expect(await answer.json()).toMatchObject({
      success: true,
      alreadyVerified: true,
    });
    await expect(
      page.getByText('If the account has an unconfirmed email, a fresh link has been sent.')
    ).toBeVisible();

    const me = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect(me.status()).toBe(200);
    expect((await me.json()).data.isVerified).toBe(true);
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});

test('profile edit saves the shared preset avatar', async ({ page, request }) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Profile avatar', { city: 'Stockholm' });

  try {
    await useSession(page, member);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Edit profile', exact: true }).click();

    const dialog = page.getByRole('dialog', { name: 'Edit profile' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Choose avatar 1' }).click();
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).pathname === '/api/v1/users/me'
    );
    await dialog.getByRole('button', { name: 'Save Changes' }).click();
    expect((await saved).status(), 'the avatar is saved').toBe(200);

    const me = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect(me.status()).toBe(200);
    expect((await me.json()).data.avatarUrl).toBe(AVATAR_PRESETS[0]);
    await expect(
      page.locator('#main-content img[src*="photo-1534528741775-53994a69daeb"]')
    ).toBeVisible();
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});

test('profile shows the persisted event count after an RSVP', async ({ page, request }) => {
  test.setTimeout(120_000);
  const host = await register(request, 'Count host', { city: 'Stockholm' });
  expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
  const guest = await register(request, 'Count guest', { city: 'Stockholm' });

  try {
    const created = await request.post(`${API}/events`, {
      headers: bearer(host),
      data: {
        title: `Count fixture ${Date.now()}`,
        category: 'FIKA',
        startsAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
        city: 'Stockholm',
        venue: 'Drop Coffee, Stockholm',
        imageUrl: '/assets/images/event-placeholder.png',
        description: '[PW] Profile count fixture.',
        joinPolicy: 'OPEN',
      },
    });
    expect(created.status(), 'create an open event').toBe(201);
    const eventId = (await created.json()).data.id as string;
    const joined = await request.post(`${API}/events/${eventId}/rsvp`, {
      headers: bearer(guest),
    });
    expect(joined.status(), 'the guest joins the event').toBe(200);

    await useSession(page, guest);
    await page.goto('/en/profile');
    const stats = page.locator('div.grid.w-full.grid-cols-3');
    await expect(stats.getByText('Events', { exact: true })).toBeVisible();
    await expect(stats.getByText('1', { exact: true })).toBeVisible();
    const me = await request.get(`${API}/users/me`, { headers: bearer(guest) });
    expect((await me.json()).data.eventsJoinedCount).toBe(1);
  } finally {
    for (const account of [guest, host]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
