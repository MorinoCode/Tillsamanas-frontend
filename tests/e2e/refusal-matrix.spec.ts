import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import {
  API,
  type Account,
  bearer,
  deleteAccounts,
  register,
  useSession,
} from './support/accounts';
import { createEventFixture, searchEventCard } from './support/events';
import { verifyHost } from './verify-host';

async function verifiedHost(
  request: APIRequestContext,
  label: string,
  accounts: Account[]
): Promise<Account> {
  const host = await register(request, label, { city: 'Stockholm' });
  accounts.push(host);
  expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
  return host;
}

async function createOpenEvent(
  request: APIRequestContext,
  host: Account,
  title: string,
  joinPolicy: 'OPEN' | 'APPROVAL' = 'OPEN'
) {
  return createEventFixture(request, host, title, { joinPolicy });
}

/**
 * A background event refresh can replace the stale Join button before the
 * click that must prove a server-side refusal. Answer GETs with 500 so the
 * rendered card stays, while the RSVP POST still reaches the real API.
 */
async function keepEventCardsStale(page: Page): Promise<void> {
  await page.route('**/api/v1/events**', (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    return route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ success: false, message: 'Fixture holds the card' }),
    });
  });
}

async function waitUntil(timestamp: number, message: string): Promise<void> {
  await expect
    .poll(() => Date.now(), { timeout: 120_000, intervals: [500, 1_000], message })
    .toBeGreaterThan(timestamp);
}

test('a guest whose event is cancelled sees the cancelled refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await verifiedHost(request, 'Cancelled refusal host', accounts);
    const guest = await register(request, 'Cancelled refusal guest', { city: 'Stockholm' });
    accounts.push(guest);
    const title = `Cancelled refusal event ${Date.now()}`;
    const event = await createOpenEvent(request, host, title);

    await page.route('**/socket.io/**', (route) => route.abort());
    await page.routeWebSocket(/socket\.io/, (socket) => socket.close());
    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();
    await keepEventCardsStale(page);

    const cancelled = await request.delete(`${API}/events/${event.id}`, {
      headers: bearer(host),
    });
    expect(cancelled.status(), 'the host cancels the event').toBe(200);
    await expect(card).toBeVisible();

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${event.id}/rsvp`
    );
    await join.click();
    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_CANCELLED' });
    await expect(
      page.getByText('This event was cancelled.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a guest whose event has ended sees the ended refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await verifiedHost(request, 'Ended refusal host', accounts);
    const guest = await register(request, 'Ended refusal guest', { city: 'Stockholm' });
    accounts.push(guest);
    const title = `Ended refusal event ${Date.now()}`;
    const startsAt = Date.now() + 70_000;
    const endsAt = startsAt + 1_000;
    const event = await createEventFixture(request, host, title, {
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
    });

    await page.route('**/socket.io/**', (route) => route.abort());
    await page.routeWebSocket(/socket\.io/, (socket) => socket.close());
    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();
    await keepEventCardsStale(page);

    // The API deliberately refuses back-dated starts. Let the fixture reach
    // its real end while the already-rendered card stays on screen.
    await waitUntil(endsAt + 1_000, 'the event reaches its end');
    await expect(card).toBeVisible();

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${event.id}/rsvp`
    );
    await join.click();
    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_ENDED' });
    await expect(
      page.getByText('This event has already ended.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a guest whose request the host declined sees the host-declined refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await verifiedHost(request, 'Declined refusal host', accounts);
    const guest = await register(request, 'Declined refusal guest', { city: 'Stockholm' });
    accounts.push(guest);
    const title = `Declined refusal event ${Date.now()}`;
    const event = await createOpenEvent(request, host, title, 'APPROVAL');

    // Abort both the WebSocket and Socket.IO's HTTP polling fallback; otherwise
    // the guest page learns about the decline and disables the stale button.
    await page.route('**/socket.io/**', (route) => route.abort());
    await page.routeWebSocket(/socket\.io/, (socket) => socket.close());
    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();
    await keepEventCardsStale(page);

    const pending = await request.post(`${API}/events/${event.id}/rsvp`, {
      headers: bearer(guest),
    });
    expect(pending.status(), 'the guest requests a place').toBe(200);
    expect((await pending.json()).data.rsvpStatus).toBe('PENDING');
    const declined = await request.post(
      `${API}/events/${event.id}/attendees/${guest.user.id}/decline`,
      { headers: bearer(host), data: { reason: 'Refusal matrix' } }
    );
    expect(declined.status(), 'the host declines the request').toBe(200);

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${event.id}/rsvp`
    );
    await join.click();
    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toMatchObject({ code: 'RSVP_HOST_DECLINED' });
    await expect(
      page.getByText('The host declined your request.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a guest with a blocked attendee sees the blocked-attendee refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await verifiedHost(request, 'Blocked attendee host', accounts);
    const blocker = await register(request, 'Blocked attendee blocker', {
      city: 'Stockholm',
    });
    accounts.push(blocker);
    const guest = await register(request, 'Blocked attendee guest', { city: 'Stockholm' });
    accounts.push(guest);
    const title = `Blocked attendee event ${Date.now()}`;
    const event = await createOpenEvent(request, host, title);
    const joined = await request.post(`${API}/events/${event.id}/rsvp`, {
      headers: bearer(blocker),
    });
    expect(joined.status(), 'the blocker joins the event').toBe(200);

    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();
    await keepEventCardsStale(page);
    const blocked = await request.post(`${API}/users/${guest.user.id}/block`, {
      headers: bearer(blocker),
    });
    expect(blocked.status(), 'the attendee blocks the guest').toBe(201);

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${event.id}/rsvp`
    );
    await join.click();
    const answer = await refused;
    expect(answer.status()).toBe(403);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_BLOCKED_ATTENDEE' });
    await expect(
      page.getByText('This event is not available because someone attending is blocked.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a sixth invitation to the same member shows the rate-limit refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const accounts: Account[] = [];
  try {
    const sender = await register(request, 'Rate limit sender', { city: 'Stockholm' });
    accounts.push(sender);
    const recipient = await register(request, 'Rate limit recipient', { city: 'Stockholm' });
    accounts.push(recipient);

    for (let index = 0; index < 5; index += 1) {
      const invited = await request.post(`${API}/invites`, {
        headers: bearer(sender),
        data: {
          recipientId: recipient.user.id,
          type: 'PLAN',
          planType: 'Coffee / Fika',
          planWhen: 'This weekend',
          planLocation: 'Cafe',
          planNote: `Declined plan ${index}`,
        },
      });
      expect(invited.status(), `invite ${index + 1} is created`).toBe(201);
      const declined = await request.patch(
        `${API}/invites/${(await invited.json()).data.id}/decline`,
        { headers: bearer(recipient) }
      );
      expect(declined.status(), `invite ${index + 1} is declined`).toBe(200);
    }

    await useSession(page, sender);
    await page.goto('/en/nearby');
    const card = page.getByTestId('nearby-card').filter({ hasText: recipient.user.name });
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.getByRole('button').first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Suggest Plan' }).click();
    const plan = page.getByRole('dialog', { name: 'Suggest a plan' });
    await plan.getByPlaceholder('e.g. a café or neighbourhood').fill('Cafe');
    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/invites'
    );
    await plan.getByRole('button', { name: 'Send plan suggestion' }).click();

    const answer = await refused;
    expect(answer.status()).toBe(429);
    expect(await answer.json()).toMatchObject({ code: 'INVITE_RATE_LIMITED' });
    await expect(
      page.getByText('Too many invitations today. Try again later.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('an invite to an event that started after the picker opened is refused', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await verifiedHost(request, 'Started invite host', accounts);
    const guest = await register(request, 'Started invite guest', { city: 'Stockholm' });
    accounts.push(guest);
    const sourceTitle = `Started invite source ${Date.now()}`;
    const targetTitle = `Started invite target ${Date.now()}`;
    const source = await createOpenEvent(request, host, sourceTitle);
    const startsAt = Date.now() + 65_000;
    const target = await createEventFixture(request, host, targetTitle, {
      startsAt: new Date(startsAt).toISOString(),
    });
    const joined = await request.post(`${API}/events/${source.id}/rsvp`, {
      headers: bearer(guest),
    });
    expect(joined.status(), 'the guest joins the source event').toBe(200);

    await useSession(page, host);
    await page.goto('/en/events');
    const sourceCard = await searchEventCard(page, sourceTitle);
    await sourceCard.getByRole('button', { name: sourceTitle, exact: true }).click();
    const eventDialog = page.getByRole('dialog');
    await expect(eventDialog).toBeVisible();
    await eventDialog.getByRole('button', { name: new RegExp(guest.user.name) }).click();
    const profile = page.getByRole('dialog', { name: guest.user.name });
    await expect(profile).toBeVisible();
    await profile.getByRole('button', { name: 'Invite to Event', exact: true }).click();

    const inviteDialog = page.getByRole('dialog', { name: 'Invite to event' });
    await expect(inviteDialog).toBeVisible();
    const targetRow = inviteDialog
      .locator('div.rounded-xl')
      .filter({ hasText: targetTitle })
      .first();
    await expect(targetRow).toBeVisible();

    // The click happens while the target is still listed, then the request is
    // held until the target's real start time. The server must refuse it even
    // though the picker rendered an upcoming event. This is the same
    // server-side race the old 70s sleep tried to prove, without depending on
    // the picker's upcoming filter keeping a stale row mounted.
    await page.route('**/api/v1/invites', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await waitUntil(startsAt + 1_000, 'the target event starts');
      return route.continue();
    });
    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/invites'
    );
    await targetRow.getByRole('button', { name: 'Invite', exact: true }).click();
    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_STARTED' });
    await expect(
      page.getByText('This event has already started.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});
