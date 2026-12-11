import { expect, test, type APIRequestContext } from '@playwright/test';
import { API, type Account, bearer, deleteAccounts, register, useSession } from './support/accounts';
import { searchEventCard } from './support/events';
import { verifyHost } from './verify-host';

const ORIGIN = 'http://localhost:3344';

function nearbyStub(users: unknown[]) {
  return {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': ORIGIN,
      'access-control-allow-credentials': 'true',
    },
    body: JSON.stringify({ success: true, data: users, locationUnknown: false }),
  };
}

async function createEvent(
  request: APIRequestContext,
  host: Account,
  title: string,
  joinPolicy: 'OPEN' | 'APPROVAL' | 'INVITE_ONLY' = 'OPEN',
  startsAt = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()
) {
  const created = await request.post(`${API}/events`, {
    headers: bearer(host),
    data: {
      title,
      category: 'FIKA',
      startsAt,
      city: 'Stockholm',
      venue: 'Drop Coffee, Stockholm',
      imageUrl: '/assets/images/event-placeholder.png',
      description: '[PW] Social edge browser fixture.',
      joinPolicy,
    },
  });
  expect(created.status(), 'create a social fixture event').toBe(201);
  return (await created.json()).data as { id: string; title: string };
}

test('a host invites a guest opened from the event guest list even when nearby omits them', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await register(request, 'Guest-list host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
    const guest = await register(request, 'Guest-list guest', { city: 'Stockholm' });
    accounts.push(guest);
    const firstTitle = `Guest-list source ${Date.now()}`;
    const secondTitle = `Guest-list target ${Date.now()}`;
    const source = await createEvent(request, host, firstTitle);
    // The invite picker reads the loaded event cache. Keep the target near the
    // front of the first feed page so this test exercises the guest-list path,
    // not page-one truncation of a busy fixture database.
    const target = await createEvent(
      request,
      host,
      secondTitle,
      'OPEN',
      new Date(Date.now() + 45 * 60 * 1000).toISOString()
    );
    const joined = await request.post(`${API}/events/${source.id}/rsvp`, {
      headers: bearer(guest),
    });
    expect(joined.status(), 'the guest joins the source event').toBe(200);

    // The target member is deliberately absent from nearby. The profile opened
    // from the attendee list must become knownUsers, or the invite is silent.
    await page.route('**/api/v1/users/nearby**', (route) => route.fulfill(nearbyStub([])));

    await useSession(page, host);
    await page.goto('/en/events');
    const sourceCard = await searchEventCard(page, firstTitle);
    await sourceCard.getByRole('button', { name: firstTitle, exact: true }).click();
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
      .filter({ hasText: secondTitle })
      .first();
    await expect(targetRow).toBeVisible();
    const sent = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/invites'
    );
    await targetRow.getByRole('button', { name: 'Invite', exact: true }).click();
    expect((await sent).status(), 'the event invite is accepted').toBe(201);

    const outbox = await request.get(`${API}/invites?type=sent`, { headers: bearer(host) });
    expect(outbox.status()).toBe(200);
    const sentRows = (await outbox.json()).data as Array<{
      recipient: { id: string };
      event: { id: string };
    }>;
    expect(
      sentRows.some(
        (row) => row.recipient.id === guest.user.id && row.event.id === target.id
      )
    ).toBe(true);
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a blocked guest profile hides invite and plan actions in the browser', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const accounts: Account[] = [];
  try {
    const viewer = await register(request, 'Blocked viewer', { city: 'Stockholm' });
    accounts.push(viewer);
    expect(await verifyHost(request, viewer.token), 'the viewer is a verified host').toBe(true);
    const blocked = await register(request, 'Blocked target', { city: 'Stockholm' });
    accounts.push(blocked);
    const title = `Blocked profile source ${Date.now()}`;
    const event = await createEvent(request, viewer, title);
    const joined = await request.post(`${API}/events/${event.id}/rsvp`, {
      headers: bearer(blocked),
    });
    expect(joined.status(), 'the target joins the real event').toBe(200);

    await useSession(page, viewer);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await card.getByRole('button', { name: title, exact: true }).click();
    const eventDialog = page.getByRole('dialog');
    await expect(eventDialog).toBeVisible();
    await eventDialog.getByRole('button', { name: new RegExp(blocked.user.name) }).click();

    const profile = page.getByRole('dialog', { name: blocked.user.name });
    await expect(profile).toBeVisible();
    await expect(
      profile.getByRole('button', { name: 'Invite to Event', exact: true })
    ).toBeVisible();
    await expect(profile.getByRole('button', { name: 'Suggest Plan', exact: true })).toBeVisible();

    page.once('dialog', (confirmation) => void confirmation.accept());
    const blockedRequest = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/users/${blocked.user.id}/block`
    );
    await profile.getByRole('button', { name: 'Block', exact: true }).click();
    expect((await blockedRequest).status(), 'the block is stored by the real API').toBe(201);

    await expect(
      profile.getByRole('button', { name: 'Invite to Event', exact: true })
    ).toHaveCount(0);
    await expect(profile.getByRole('button', { name: 'Suggest Plan', exact: true })).toHaveCount(0);
    await expect(profile.getByRole('button', { name: 'Unblock', exact: true })).toBeVisible();

    // Closing the profile must not leave the blocked guest in the open event.
    // Otherwise reopening that stale row restores Invite and Suggest Plan.
    await profile.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(profile).toHaveCount(0);
    await expect(eventDialog).toBeVisible();
    await expect(
      eventDialog.getByRole('button', { name: new RegExp(blocked.user.name) })
    ).toHaveCount(0);

    const storedProfile = await request.get(`${API}/users/${blocked.user.id}`, {
      headers: bearer(viewer),
    });
    expect(storedProfile.status()).toBe(200);
    expect((await storedProfile.json()).data.isBlockedByMe).toBe(true);

    const list = await request.get(`${API}/users/me/blocks`, { headers: bearer(viewer) });
    expect(list.status()).toBe(200);
    expect(
      (await list.json()).data.some(
        (row: { user: { id: string } }) => row.user.id === blocked.user.id
      )
    ).toBe(true);
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a plan draft resets when another real guest opens and a blank place is not sent', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const accounts: Account[] = [];
  try {
    const viewer = await register(request, 'Plan draft viewer', { city: 'Stockholm' });
    accounts.push(viewer);
    expect(await verifyHost(request, viewer.token), 'the viewer is a verified host').toBe(true);
    const first = await register(request, 'Plan first guest', { city: 'Stockholm' });
    accounts.push(first);
    const second = await register(request, 'Plan second guest', { city: 'Stockholm' });
    accounts.push(second);
    const title = `Plan draft source ${Date.now()}`;
    const event = await createEvent(request, viewer, title);
    for (const guest of [first, second]) {
      const joined = await request.post(`${API}/events/${event.id}/rsvp`, {
        headers: bearer(guest),
      });
      expect(joined.status(), 'a real guest joins the source event').toBe(200);
    }

    const posts: string[] = [];
    page.on('request', (outbound) => {
      if (
        outbound.method() === 'POST' &&
        new URL(outbound.url()).pathname === '/api/v1/invites'
      ) {
        posts.push(outbound.url());
      }
    });

    await useSession(page, viewer);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await card.getByRole('button', { name: title, exact: true }).click();
    const eventDialog = page.getByRole('dialog');
    await expect(eventDialog).toBeVisible();

    await eventDialog.getByRole('button', { name: new RegExp(first.user.name) }).click();
    let profile = page.getByRole('dialog', { name: first.user.name });
    await expect(profile).toBeVisible();
    await profile.getByRole('button', { name: 'Suggest Plan', exact: true }).click();
    let dialog = page.getByRole('dialog', { name: 'Suggest a plan' });
    await expect(dialog).toBeVisible();
    await dialog.getByPlaceholder('e.g. a café or neighbourhood').fill('Draft for the first guest');
    await dialog
      .getByPlaceholder('Hi! I saw you like fika too — want to grab a coffee?')
      .fill('Draft note for the first guest');
    await dialog.getByRole('button', { name: /Dinner \/ Food/ }).click();
    await dialog.getByRole('button', { name: /Next week/ }).click();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toHaveCount(0);

    await eventDialog.getByRole('button', { name: new RegExp(second.user.name) }).click();
    profile = page.getByRole('dialog', { name: second.user.name });
    await expect(profile).toBeVisible();
    await profile.getByRole('button', { name: 'Suggest Plan', exact: true }).click();
    dialog = page.getByRole('dialog', { name: 'Suggest a plan' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByPlaceholder('e.g. a café or neighbourhood')).toHaveValue('');
    await expect(
      dialog.getByPlaceholder('Hi! I saw you like fika too — want to grab a coffee?')
    ).toHaveValue('');
    await expect(dialog.getByRole('button', { name: /Coffee \/ Fika/ })).toHaveClass(
      /border-saffron/
    );
    await expect(dialog.getByRole('button', { name: /This weekend/ })).toHaveClass(
      /border-saffron/
    );

    await dialog.getByPlaceholder('e.g. a café or neighbourhood').fill('   ');
    await dialog.getByRole('button', { name: 'Send plan suggestion', exact: true }).click();
    await expect(dialog).toBeVisible();
    expect(posts, 'a whitespace-only place never reaches the API').toHaveLength(0);
  } finally {
    await deleteAccounts(request, accounts);
  }
});
