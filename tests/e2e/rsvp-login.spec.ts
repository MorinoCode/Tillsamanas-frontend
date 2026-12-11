import { expect, test, type APIRequestContext } from '@playwright/test';
import { API, PASSWORD, bearer, register } from './support/accounts';
import { verifyHost } from './verify-host';

/**
 * The API-level RSVP rules are covered elsewhere; this spec walks the member's
 * actual browser path: the real sign-in form, the feed card, the Join control,
 * the persisted RSVP, and the disabled state of an invite-only card.
 */
async function hostedEvent(
  request: APIRequestContext,
  title: string,
  joinPolicy: 'OPEN' | 'INVITE_ONLY'
) {
  const host = await register(request, 'Journey host', { city: 'Stockholm' });
  const verified = await verifyHost(request, host.token);
  if (!verified) {
    const message =
      'hosting requires a confirmed email; run the API with MAIL_TRANSPORT=file and set MAIL_DIR';
    if (process.env.CI) throw new Error(message);
    test.skip(true, message);
  }

  const created = await request.post(`${API}/events`, {
    headers: bearer(host),
    data: {
      title,
      category: 'FIKA',
      startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      city: 'Stockholm',
      venue: 'Drop Coffee, Stockholm',
      imageUrl: '/assets/images/event-placeholder.png',
      description: '[PW] Browser RSVP journey fixture.',
      joinPolicy,
    },
  });
  expect(created.status(), `create a ${joinPolicy} event`).toBe(201);
  return { host, event: (await created.json()).data as { id: string } };
}

test('a member signs in, joins an open event, and sees invite-only cards disabled', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  const openTitle = `Open journey ${stamp}`;
  const inviteTitle = `Invite journey ${stamp}`;
  const open = await hostedEvent(request, openTitle, 'OPEN');
  const inviteOnly = await hostedEvent(request, inviteTitle, 'INVITE_ONLY');
  const guest = await register(request, 'Journey guest', { city: 'Stockholm' });

  try {
    await page.goto('/en/auth/login');
    await page.getByLabel('Email Address').fill(guest.user.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/events/, { timeout: 15_000 });

    // The shared fixture database can hold many events. Find the unique title
    // through the real search control instead of assuming it is on page one.
    const search = page.getByRole('searchbox', { name: /Search events/ });
    await expect(search).toBeVisible({ timeout: 15_000 });
    await search.fill(openTitle);
    const openCard = page.locator('article', { hasText: openTitle }).first();
    await expect(openCard).toBeVisible({ timeout: 15_000 });
    const join = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes(`/api/v1/events/${open.event.id}/rsvp`)
    );
    await openCard.getByRole('button', { name: `Join — ${openTitle}` }).click();
    expect((await join).status(), 'the browser sends the RSVP').toBe(200);
    await expect(openCard.getByRole('button', { name: /^Going/ })).toBeVisible();

    // The visible state must match the durable attendee row.
    const detail = await request.get(`${API}/events/${open.event.id}`, {
      headers: bearer(guest),
    });
    expect(detail.status()).toBe(200);
    expect((await detail.json()).data.rsvpStatus).toBe('APPROVED');

    await search.fill(inviteTitle);
    const inviteCard = page.locator('article', { hasText: inviteTitle }).first();
    await expect(inviteCard).toBeVisible({ timeout: 15_000 });
    const inviteButton = inviteCard.getByRole('button', {
      name: `Invite only — ${inviteTitle}`,
    });
    await expect(inviteButton).toBeDisabled();
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(guest),
      data: { password: PASSWORD, lang: 'en' },
    });
    for (const host of [open.host, inviteOnly.host]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(host),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
