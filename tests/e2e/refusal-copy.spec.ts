import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import {
  API,
  PASSWORD,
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

async function sourceWithGuest(
  request: APIRequestContext,
  accounts: Account[],
  hostLabel: string,
  guestLabel: string
) {
  const host = await verifiedHost(request, hostLabel, accounts);
  const guest = await register(request, guestLabel, { city: 'Stockholm' });
  accounts.push(guest);
  const title = `Private refusal source ${Date.now()}`;
  const event = await createEventFixture(request, host, title);
  const joined = await request.post(`${API}/events/${event.id}/rsvp`, {
    headers: bearer(guest),
  });
  expect(joined.status(), 'the guest joins the source event').toBe(200);
  return { host, guest, title };
}

async function openGuestProfile(
  page: Page,
  host: Account,
  title: string,
  guest: Account
): Promise<Locator> {
  await useSession(page, host);
  await page.goto('/en/events');
  const card = await searchEventCard(page, title);
  await card.getByRole('button', { name: title, exact: true }).click();
  const eventDialog = page.getByRole('dialog');
  await expect(eventDialog).toBeVisible();
  await eventDialog.getByRole('button', { name: new RegExp(guest.user.name) }).click();
  const profile = page.getByRole('dialog', { name: guest.user.name });
  await expect(profile).toBeVisible();
  return profile;
}

async function sendPlan(page: Page, profile: Locator) {
  await expect(
    profile.getByRole('button', { name: 'Suggest Plan', exact: true })
  ).toBeVisible();
  await profile.getByRole('button', { name: 'Suggest Plan', exact: true }).click();
  const plan = page.getByRole('dialog', { name: 'Suggest a plan' });
  await expect(plan).toBeVisible();
  await plan.getByPlaceholder('e.g. a café or neighbourhood').fill('Cafe');
  const refused = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/invites'
  );
  await plan.getByRole('button', { name: 'Send plan suggestion' }).click();
  return refused;
}

/**
 * The API owns the refusal reason. These journeys prove the browser shows each
 * specific localized reason instead of a generic "could not send" toast.
 */
test('a duplicate plan invite shows the API reason', async ({ page, request }) => {
  test.setTimeout(60_000);
  const sender = await register(request, 'Refusal sender', { city: 'Stockholm' });
  const recipient = await register(request, 'Refusal recipient', { city: 'Stockholm' });
  const accounts = [sender, recipient];

  try {
    const pending = await request.post(`${API}/invites`, {
      headers: bearer(sender),
      data: {
        recipientId: recipient.user.id,
        type: 'PLAN',
        planType: 'Coffee / Fika',
        planWhen: 'This weekend',
        planLocation: 'Cafe',
        planNote: 'First plan',
      },
    });
    expect(pending.status(), 'create the first pending invite').toBe(201);

    await useSession(page, sender);
    await page.goto('/en/nearby');

    const card = page.getByTestId('nearby-card').filter({ hasText: recipient.user.name });
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.getByRole('button').first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Suggest Plan' }).click();
    await page.getByPlaceholder('e.g. a café or neighbourhood').fill('Cafe');
    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        /\/api\/v1\/invites$/.test(new URL(response.url()).pathname)
    );
    await page.getByRole('button', { name: 'Send plan suggestion' }).click();

    const answer = await refused;
    expect(answer.status(), 'the duplicate invite is refused').toBe(409);
    expect(await answer.json()).toMatchObject({ code: 'INVITE_ALREADY_PENDING' });

    await expect(
      page.getByText('There is already a pending invitation between you two.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a member who turns private after the profile opens shows the private refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const { host, guest, title } = await sourceWithGuest(
      request,
      accounts,
      'Private refusal host',
      'Private refusal guest'
    );
    const profile = await openGuestProfile(page, host, title, guest);

    const madePrivate = await request.put(`${API}/users/me`, {
      headers: bearer(guest),
      data: { isPrivateMode: true },
    });
    expect(madePrivate.status(), 'the guest turns on private mode').toBe(200);

    const answer = await sendPlan(page, profile);
    expect(answer.status(), 'the private recipient is refused').toBe(403);
    expect(await answer.json()).toMatchObject({ code: 'RECIPIENT_PRIVATE' });
    await expect(
      page.getByText('This member is not accepting invitations right now.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a recipient who blocks the host after the profile opens shows the blocked refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const { host, guest, title } = await sourceWithGuest(
      request,
      accounts,
      'Blocked refusal host',
      'Blocked refusal guest'
    );
    const profile = await openGuestProfile(page, host, title, guest);

    const blocked = await request.post(`${API}/users/${host.user.id}/block`, {
      headers: bearer(guest),
    });
    expect(blocked.status(), 'the guest blocks the host').toBe(201);

    const answer = await sendPlan(page, profile);
    expect(answer.status(), 'the blocked recipient is refused').toBe(403);
    expect(await answer.json()).toMatchObject({ code: 'RECIPIENT_BLOCKED' });
    await expect(
      page.getByText('You cannot invite this member.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a recipient who deletes the account after the profile opens shows the missing refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  let deletedGuestId = '';
  try {
    const { host, guest, title } = await sourceWithGuest(
      request,
      accounts,
      'Missing refusal host',
      'Missing refusal guest'
    );
    const profile = await openGuestProfile(page, host, title, guest);

    const deleted = await request.delete(`${API}/users/me`, {
      headers: bearer(guest),
      data: { password: PASSWORD, lang: 'en' },
    });
    expect(deleted.status(), 'the guest deletes the account').toBe(200);
    deletedGuestId = guest.user.id;

    const answer = await sendPlan(page, profile);
    expect(answer.status(), 'the missing recipient is refused').toBe(404);
    expect(await answer.json()).toMatchObject({ code: 'RECIPIENT_NOT_FOUND' });
    await expect(
      page.getByText('This member is not available.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(
      request,
      accounts.filter((account) => account.user.id !== deletedGuestId)
    );
  }
});

test('a member whose last place was taken sees the full-event refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await verifiedHost(request, 'Full refusal host', accounts);
    const first = await register(request, 'Full refusal first', { city: 'Stockholm' });
    accounts.push(first);
    const second = await register(request, 'Full refusal second', { city: 'Stockholm' });
    accounts.push(second);
    const title = `Full refusal fixture ${Date.now()}`;
    // The host is an approved attendee. One free place is what the second
    // guest takes before the already-rendered first-guest card tries to join.
    const event = await createEventFixture(request, host, title, { spotsLeft: 2 });

    await useSession(page, first);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();

    const taken = await request.post(`${API}/events/${event.id}/rsvp`, {
      headers: bearer(second),
    });
    expect(taken.status(), 'the second guest takes the last place').toBe(200);

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${event.id}/rsvp`
    );
    await join.click();

    const answer = await refused;
    expect(answer.status(), 'the full event is refused').toBe(409);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_FULL' });
    await expect(page.getByText('This event is full.').first()).toBeVisible({ timeout: 10_000 });
    await expect(card.getByRole('button', { name: /^Going/ })).toHaveCount(0);
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a guest blocked after the feed renders sees the unavailable refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await verifiedHost(request, 'Unavailable refusal host', accounts);
    const guest = await register(request, 'Unavailable refusal guest', { city: 'Stockholm' });
    accounts.push(guest);
    const title = `Blocked refusal event ${Date.now()}`;
    const event = await createEventFixture(request, host, title);

    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();

    const blocked = await request.post(`${API}/users/${guest.user.id}/block`, {
      headers: bearer(host),
    });
    expect(blocked.status(), 'the host blocks the guest').toBe(201);

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${event.id}/rsvp`
    );
    await join.click();

    const answer = await refused;
    expect(answer.status(), 'the blocked guest is refused').toBe(403);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_UNAVAILABLE' });
    await expect(
      page.getByText('This event is not available.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a guest whose event turns invite-only after render sees the invite-only refusal', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await verifiedHost(request, 'Invite-only refusal host', accounts);
    const guest = await register(request, 'Invite-only refusal guest', { city: 'Stockholm' });
    accounts.push(guest);
    const title = `Invite-only refusal event ${Date.now()}`;
    const event = await createEventFixture(request, host, title);

    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();

    const changed = await request.patch(`${API}/events/${event.id}`, {
      headers: bearer(host),
      data: { joinPolicy: 'INVITE_ONLY' },
    });
    expect(changed.status(), 'the host makes the event invite-only').toBe(200);

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${event.id}/rsvp`
    );
    await join.click();

    const answer = await refused;
    expect(answer.status(), 'the invite-only event is refused').toBe(403);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_INVITE_ONLY' });
    await expect(
      page.getByText('This event is invitation only.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});
