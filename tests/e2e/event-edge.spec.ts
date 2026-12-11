import { expect, test, type APIRequestContext } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';
import { searchEventCard } from './support/events';
import { verifyHost } from './verify-host';

async function verifiedHost(request: APIRequestContext, label: string) {
  const host = await register(request, label, { city: 'Stockholm' });
  expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
  return host;
}

async function createEvent(
  request: APIRequestContext,
  host: Awaited<ReturnType<typeof register>>,
  title: string,
  joinPolicy: 'OPEN' | 'APPROVAL' | 'INVITE_ONLY' = 'OPEN'
): Promise<string> {
  const created = await request.post(`${API}/events`, {
    headers: bearer(host),
    data: {
      title,
      category: 'FIKA',
      startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      city: 'Stockholm',
      venue: 'Drop Coffee, Stockholm',
      imageUrl: '/assets/images/event-placeholder.png',
      description: '[PW] Event edge browser fixture.',
      joinPolicy,
    },
  });
  expect(created.status(), 'create the browser fixture').toBe(201);
  return (await created.json()).data.id as string;
}

test('the host form rejects blank, short and invalid capacity before any request', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const host = await verifiedHost(request, 'Form host');

  try {
    await useSession(page, host);
    await page.goto('/en/events');
    await page.getByRole('button', { name: /host event/i }).first().click();
    const dialog = page.getByRole('dialog', { name: /host event/i });
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: /publish event/i }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Fill in the title, public place and description.'
    );

    await dialog.getByLabel('Event title').fill('Hi');
    await dialog.getByLabel('Area / public place').fill('Drop Coffee, Stockholm');
    await dialog.getByLabel('Description').fill('A valid description.');
    await dialog.getByRole('button', { name: /publish event/i }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'The title must be at least 3 characters.'
    );

    const date = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await dialog.getByLabel('Event title').fill(`Form fixture ${Date.now()}`);
    await dialog.getByLabel('Date').fill(date);
    await dialog.getByLabel('Start time').fill('19:00');
    await dialog.locator('#event-create-city').selectOption('Stockholm');
    await dialog.locator('#event-capacity').fill('0');
    await dialog.getByRole('button', { name: /publish event/i }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Capacity must be a whole number between 1 and 10,000.'
    );

    await dialog.locator('#event-capacity').fill('2');
    await dialog.getByLabel('Price (SEK)').fill('-1');
    await dialog.getByRole('button', { name: /publish event/i }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'The price must be between 0 and 100,000.'
    );
    await expect(
      dialog.getByLabel('Private details (approved guests only)')
    ).toHaveAttribute('maxlength', '2000');
    await expect(dialog.getByLabel('Image URL (optional)')).toHaveAttribute(
      'maxlength',
      '2000'
    );
    await expect(dialog).toBeVisible();
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(host),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});

test('a pending RSVP becomes a cancelled card and the event calendar failure is visible', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const host = await verifiedHost(request, 'Cancel host');
  const guest = await register(request, 'Cancel guest', { city: 'Stockholm' });
  const title = `Cancel fixture ${Date.now()}`;
  const eventId = await createEvent(request, host, title, 'APPROVAL');

  try {
    const rsvp = await request.post(`${API}/events/${eventId}/rsvp`, {
      headers: bearer(guest),
    });
    expect(rsvp.status()).toBe(200);
    expect((await rsvp.json()).data.rsvpStatus).toBe('PENDING');

    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await expect(card).toContainText('Pending — cancel request');

    await card.getByRole('button', { name: title, exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toBeVisible();
    await page.route('**/calendar.ics**', (route) => route.abort('failed'), { times: 1 });
    await detail.getByRole('button', { name: 'Add to calendar (ICS)' }).click();
    await expect(detail.getByRole('alert')).toHaveText(
      'Could not download the calendar file. Please try again.'
    );
    await page.keyboard.press('Escape');
    await expect(detail).toHaveCount(0);

    const cancelled = await request.delete(`${API}/events/${eventId}`, {
      headers: bearer(host),
    });
    expect(cancelled.status(), 'the host cancels the event').toBe(200);

    const feed = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/events'
    );
    await page.reload();
    await feed.catch(() => undefined);
    const cancelledCard = await searchEventCard(page, title);
    await expect(cancelledCard).toContainText('Cancelled');
    await expect(cancelledCard.getByRole('button', { name: /^Join|^Request/ })).toHaveCount(0);
  } finally {
    for (const account of [guest, host]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});

test('invite-only and declined cards disable joining and the detail explains the terminal state', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const host = await verifiedHost(request, 'Terminal host');
  const guest = await register(request, 'Terminal guest', { city: 'Stockholm' });
  const inviteTitle = `Invite-only fixture ${Date.now()}`;
  const declinedTitle = `Declined fixture ${Date.now()}`;
  const inviteId = await createEvent(request, host, inviteTitle, 'INVITE_ONLY');
  const declinedId = await createEvent(request, host, declinedTitle, 'APPROVAL');

  try {
    const pending = await request.post(`${API}/events/${declinedId}/rsvp`, {
      headers: bearer(guest),
    });
    expect(pending.status()).toBe(200);
    const declined = await request.post(
      `${API}/events/${declinedId}/attendees/${guest.user.id}/decline`,
      { headers: bearer(host), data: { reason: 'Fixture decision' } }
    );
    expect(declined.status(), 'the host declines the request').toBe(200);

    await useSession(page, guest);
    await page.goto('/en/events');
    const search = page.getByRole('searchbox', { name: /Search events/ });
    await expect(search).toBeVisible({ timeout: 15_000 });
    const inviteSearch = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).searchParams.get('q') === inviteTitle
    );
    await search.fill(inviteTitle);
    await inviteSearch;

    const inviteCard = page.locator('article', { hasText: inviteTitle }).first();
    await expect(inviteCard).toBeVisible({ timeout: 15_000 });
    const inviteOnly = inviteCard.getByRole('button', { name: /Invite only/ });
    await expect(inviteOnly).toBeDisabled();
    await inviteOnly.click({ force: true });
    await expect(inviteCard).toBeVisible();

    const declinedSearch = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).searchParams.get('q') === declinedTitle
    );
    await search.fill(declinedTitle);
    await declinedSearch;
    const declinedCard = page.locator('article', { hasText: declinedTitle }).first();
    await expect(declinedCard).toBeVisible({ timeout: 15_000 });
    const declinedButton = declinedCard.getByRole('button', { name: /Request declined/ });
    await expect(declinedButton).toBeDisabled();
    await declinedCard.getByRole('button', { name: declinedTitle, exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail.getByText('The host declined this request.')).toBeVisible();
    await page.keyboard.press('Escape');

    const cancelled = await request.delete(`${API}/events/${inviteId}`, {
      headers: bearer(host),
    });
    expect(cancelled.status(), 'cancel the invite-only event').toBe(200);
    await page.reload();
    await expect(search).toBeVisible({ timeout: 15_000 });
    const cancelledSearch = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).searchParams.get('q') === inviteTitle
    );
    await search.fill(inviteTitle);
    await cancelledSearch;
    const cancelledCard = page.locator('article', { hasText: inviteTitle }).first();
    await expect(cancelledCard).toContainText('Cancelled');
    await cancelledCard.getByRole('button', { name: inviteTitle, exact: true }).click();
    await expect(
      page.getByRole('dialog').getByText('The host cancelled this event. It will not take place.')
    ).toBeVisible();
  } finally {
    for (const account of [guest, host]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});

test('a cancelled event invite shows the cancelled stamp and hides Accept', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const host = await verifiedHost(request, 'Invite cancel host');
  const guest = await register(request, 'Invite cancel guest', { city: 'Stockholm' });
  const title = `Invite cancel fixture ${Date.now()}`;
  const eventId = await createEvent(request, host, title);

  try {
    const invite = await request.post(`${API}/invites`, {
      headers: bearer(host),
      data: { recipientId: guest.user.id, type: 'EVENT', eventId },
    });
    expect(invite.status()).toBe(201);
    const cancelled = await request.delete(`${API}/events/${eventId}`, {
      headers: bearer(host),
    });
    expect(cancelled.status()).toBe(200);

    await useSession(page, guest);
    const feed = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/invites'
    );
    await page.goto('/en/invites');
    await feed.catch(() => undefined);
    const card = page.getByTestId('invite-card').filter({ hasText: title }).first();
    await expect(card).toBeVisible({ timeout: 15_000 });
    await expect(card).toContainText('Cancelled');
    await expect(card.getByRole('button', { name: 'Accept', exact: true })).toHaveCount(0);
  } finally {
    for (const account of [guest, host]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
