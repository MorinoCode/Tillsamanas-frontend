import { expect, test } from '@playwright/test';
import { API, type Account, deleteAccounts, register, useSession } from './support/accounts';
import { createEventFixture, searchEventCard } from './support/events';
import {
  enrollModerator,
  moderatorSession,
  reauthenticate,
} from './support/moderator';
import { verifyHost } from './verify-host';

/**
 * Moderation hides an event from every live surface. A browser whose realtime
 * socket is down can still hold the old card, so its next RSVP must receive the
 * same 404 as every hidden read and must not reveal the event's prior state.
 */
test('a stale card cannot RSVP to a hidden event or confirm that it existed', async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  const accounts: Account[] = [];
  let eventId = '';
  let moderatorToken = '';

  try {
    const host = await register(request, 'Hidden RSVP host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
    const guest = await register(request, 'Hidden RSVP guest', { city: 'Stockholm' });
    accounts.push(guest);
    const title = `Hidden RSVP fixture ${Date.now()}`;

    const event = await createEventFixture(request, host, title);
    eventId = event.id;

    // A disconnected realtime socket leaves the already-rendered card in place.
    await page.routeWebSocket(/socket\.io/, (socket) => socket.close());
    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await expect(card.getByRole('button', { name: `Join — ${title}`, exact: true })).toBeEnabled();

    const moderator = enrollModerator('hidden-rsvp');
    moderatorToken = await moderatorSession(request, moderator);
    await reauthenticate(request, moderatorToken, moderator);
    const hidden = await request.post(`${API}/moderation/events/${eventId}/hide`, {
      headers: { authorization: `Bearer ${moderatorToken}` },
      data: { reason: 'stale-browser refusal proof' },
    });
    expect(hidden.status(), 'the moderator hides the event').toBe(200);
    await expect(card).toBeVisible();

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${eventId}/rsvp`
    );
    await card.getByRole('button', { name: `Join — ${title}`, exact: true }).click();

    const answer = await refused;
    expect(answer.status(), 'a hidden event answers 404, not a stateful 409').toBe(404);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_NOT_FOUND' });
    await expect(
      page.getByText('This event is not available.').first()
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('This event was cancelled.')).toHaveCount(0);
  } finally {
    if (eventId && moderatorToken) {
      await request
        .post(`${API}/moderation/events/${eventId}/restore`, {
          headers: { authorization: `Bearer ${moderatorToken}` },
        })
        .catch(() => undefined);
    }
    await deleteAccounts(request, accounts);
  }
});
