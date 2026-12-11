import { expect, test, type APIRequestContext } from '@playwright/test';
import { bearer, register, useSession } from './support/accounts';
import { searchEventCard } from './support/events';
import { verifyHost } from './verify-host';

/**
 * The API-level RSVP approval is covered by the safety suite, but the host's
 * actual decision UI was not: EventDetailModal fetches the host-only attendee
 * list and must turn Approve/Decline into the committed status. This walks the
 * real modal in a browser.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';

async function createApprovalEvent(request: APIRequestContext, title: string) {
  const host = await register(request, 'Host decision', { city: 'Stockholm' });
  const verified = await verifyHost(request, host.token);
  if (!verified) {
    const message =
      'hosting requires a confirmed email; run the API with MAIL_TRANSPORT=file and set MAIL_DIR';
    if (process.env.CI) throw new Error(message);
    test.skip(true, message);
  }

  const startsAt = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
  const created = await request.post(`${API}/events`, {
    headers: bearer(host),
    data: {
      title,
      category: 'FIKA',
      startsAt,
      city: 'Stockholm',
      venue: 'Drop Coffee, Stockholm',
      imageUrl: '/assets/images/event-placeholder.png',
      description: '[PW] Host decision browser fixture.',
      joinPolicy: 'APPROVAL',
    },
  });
  expect(created.status(), 'create an approval-required event').toBe(201);
  return { host, event: (await created.json()).data as { id: string } };
}

test('a host approves one pending request and declines another in the event dialog', async ({
  page,
  request,
}) => {
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  const title = `Host decision ${stamp}`;
  const { host, event } = await createApprovalEvent(request, title);

  const first = await register(request, 'Guest approve');
  const second = await register(request, 'Guest decline');

  for (const guest of [first, second]) {
    const rsvp = await request.post(`${API}/events/${event.id}/rsvp`, {
      headers: bearer(guest),
    });
    expect(rsvp.status()).toBe(200);
    expect((await rsvp.json()).data.rsvpStatus).toBe('PENDING');
  }

  await useSession(page, host);
  const feed = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/events') && response.request().method() === 'GET'
  );
  const inbox = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/notifications') &&
      response.request().method() === 'GET'
  );
  await page.goto('/en/events');
  await feed.catch(() => undefined);
  await inbox.catch(() => undefined);

  // A host must be able to tell who is asking and land on the event list, not
  // on the chat. This is the notification created by the guest's RSVP above.
  await page.getByRole('button', { name: 'Notifications' }).click();
  const requestNotice = page
    .locator('a[href="/en/events"]')
    .filter({ hasText: first.user.name })
    .filter({ hasText: title });
  await expect(requestNotice).toBeVisible();
  await expect(requestNotice).toContainText('asked to join');
  await page.getByRole('button', { name: 'Notifications' }).click();

  const card = await searchEventCard(page, title);
  await card.getByRole('button', { name: title, exact: true }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(`${title}`)).toBeVisible();

  const firstRow = dialog.locator('li').filter({ hasText: first.user.name });
  const secondRow = dialog.locator('li').filter({ hasText: second.user.name });
  await expect(firstRow).toContainText('Pending');
  await expect(secondRow).toContainText('Pending');

  const approve = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes(`/attendees/${first.user.id}/approve`)
  );
  await firstRow.getByRole('button', { name: 'Approve', exact: true }).click();
  expect((await approve).status()).toBe(200);
  await expect(firstRow).toContainText('Confirmed');
  await expect(firstRow.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0);

  const reason = 'The guest list is full for this table.';
  await secondRow.getByLabel('Reason for the guest').fill(reason);
  const decline = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes(`/attendees/${second.user.id}/decline`)
  );
  await secondRow.getByRole('button', { name: 'Decline', exact: true }).click();
  expect((await decline).status()).toBe(200);
  await expect(secondRow).toContainText('Declined');
  await expect(secondRow).toContainText(reason);

  // The browser surface and the persisted rows must agree.
  const detail = await request.get(`${API}/events/${event.id}`, { headers: bearer(host) });
  expect(detail.status()).toBe(200);
  const attendees = (await detail.json()).data.attendees as Array<{
    id: string;
    status: string;
    decisionReason: string | null;
  }>;
  expect(attendees.find((row) => row.id === first.user.id)?.status).toBe('APPROVED');
  expect(attendees.find((row) => row.id === second.user.id)?.status).toBe('REJECTED');
  expect(attendees.find((row) => row.id === second.user.id)?.decisionReason).toBe(reason);
});
