import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';

/**
 * The invites screen is where a member actually answers an invitation, but the
 * suite used to accept through the API (`chat.spec.ts`). This drives the real
 * buttons: accept one plan, decline another, then open the chat from the row
 * that was accepted — the only way to prove the screen and the gate agree.
 */
test('a member accepts one invite and declines another on the invites screen', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const sender = await register(request, 'Invite sender', { city: 'Stockholm' });
  // A second sender: the API refuses a duplicate pending invite between the
  // same two members, so the declined row needs its own author.
  const otherSender = await register(request, 'Invite other', { city: 'Stockholm' });
  const recipient = await register(request, 'Invite recipient', { city: 'Stockholm' });

  const planInvite = async (from: typeof sender, note: string) => {
    const response = await request.post(`${API}/invites`, {
      headers: bearer(from),
      data: {
        recipientId: recipient.user.id,
        type: 'PLAN',
        planType: 'FIKA',
        planWhen: 'Tomorrow afternoon',
        planLocation: 'Drop Coffee, Stockholm',
        planNote: note,
      },
    });
    expect(response.status(), 'create a plan invitation').toBe(201);
    return (await response.json()).data as { id: string };
  };

  const toAccept = await planInvite(sender, 'Note for accept');
  const toDecline = await planInvite(otherSender, 'Note for decline');

  await useSession(page, recipient);
  const receivedFeed = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      response.url().includes('/api/v1/invites?type=received')
  );
  const sentFeed = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      response.url().includes('/api/v1/invites?type=sent')
  );
  await page.goto('/en/invites');
  const staleReceived = await (await receivedFeed).json();
  const staleSent = await (await sentFeed).json();

  const card = (note: string) => page.getByTestId('invite-card').filter({ hasText: note }).last();

  const acceptCard = card('Note for accept');
  await expect(acceptCard).toBeVisible({ timeout: 15_000 });
  const accepted = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' &&
      response.url().includes(`/api/v1/invites/${toAccept.id}`)
  );
  await acceptCard.getByRole('button', { name: 'Accept', exact: true }).click();
  expect((await accepted).status(), 'the browser accepts the invite').toBe(200);
  await expect(acceptCard.getByText(/Accepted/)).toBeVisible();
  await expect(acceptCard.getByRole('button', { name: 'Accept', exact: true })).toHaveCount(0);

  const declineCard = card('Note for decline');
  const declined = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' &&
      response.url().includes(`/api/v1/invites/${toDecline.id}`)
  );
  await declineCard.getByRole('button', { name: 'Decline', exact: true }).click();
  expect((await declined).status(), 'the browser declines the invite').toBe(200);
  await expect(declineCard.getByText('Declined', { exact: true })).toBeVisible();
  await expect(declineCard.getByRole('button', { name: 'Decline', exact: true })).toHaveCount(0);

  // The server has committed both decisions, but an invite snapshot already in
  // flight can still contain the old PENDING rows. A new invitation wakes the
  // recipient socket, which refreshes invites. The committed decisions must
  // survive that stale snapshot and a later remount of the tab.
  await page.route('**/api/v1/invites*', async (route) => {
    const request = route.request();
    if (request.method() !== 'GET') {
      await route.continue();
      return;
    }
    const type = new URL(request.url()).searchParams.get('type');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(type === 'sent' ? staleSent : staleReceived),
    });
  });
  try {
    const refresh = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        response.url().includes('/api/v1/invites')
    );
    const nudge = await request.post(`${API}/invites`, {
      headers: bearer(otherSender),
      data: {
        recipientId: recipient.user.id,
        type: 'PLAN',
        planType: 'FIKA',
        planWhen: 'Friday',
        planLocation: 'Cafe',
        planNote: 'Refresh after decisions',
      },
    });
    expect(nudge.status(), 'a new invitation wakes the invite refresh').toBe(201);
    expect((await refresh).status(), 'the stale refresh reaches the tab').toBe(200);
    await expect(acceptCard.getByText(/Accepted/)).toBeVisible();
    await expect(declineCard.getByText('Declined', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Events', exact: true }).first().click();
    await expect(page).toHaveURL(/\/en\/events$/);
    await page.getByRole('link', { name: 'Invites', exact: true }).first().click();
    await expect(page).toHaveURL(/\/en\/invites$/);
    const acceptedAfterRemount = card('Note for accept');
    const declinedAfterRemount = card('Note for decline');
    await expect(acceptedAfterRemount.getByText(/Accepted/)).toBeVisible();
    await expect(declinedAfterRemount.getByText('Declined', { exact: true })).toBeVisible();
    await expect(
      acceptedAfterRemount.getByRole('button', { name: 'Accept', exact: true })
    ).toHaveCount(0);
  } finally {
    await page.unroute('**/api/v1/invites*');
  }

  // The accepted row opens the conversation the API unlocked.
  await card('Note for accept')
    .getByRole('button', { name: 'Chat', exact: true })
    .click();
  await expect(page).toHaveURL(/\/en\/chat$/);
  await expect(page.getByText(sender.user.name).first()).toBeVisible({ timeout: 15_000 });

  // And the durable rows match what the screen showed.
  const listed = await request.get(`${API}/invites?type=received`, {
    headers: bearer(recipient),
  });
  expect(listed.status()).toBe(200);
  const received = (await listed.json()).data as Array<{ id: string; status: string }>;
  expect(received.find((invite) => invite.id === toAccept.id)?.status).toBe('ACCEPTED');
  expect(received.find((invite) => invite.id === toDecline.id)?.status).toBe('DECLINED');

  const unlock = await request.get(`${API}/chat/conversations`, { headers: bearer(recipient) });
  expect(unlock.status()).toBe(200);
  expect(JSON.stringify(await unlock.json())).toContain(sender.user.name);
});

test('a repeated accept while the first request is in flight sends one decision', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const sender = await register(request, 'Race sender', { city: 'Stockholm' });
  const recipient = await register(request, 'Race recipient', { city: 'Stockholm' });
  const note = `Race invite ${Date.now()}`;
  const created = await request.post(`${API}/invites`, {
    headers: bearer(sender),
    data: {
      recipientId: recipient.user.id,
      type: 'PLAN',
      planType: 'FIKA',
      planWhen: 'Tomorrow afternoon',
      planLocation: 'Drop Coffee, Stockholm',
      planNote: note,
    },
  });
  expect(created.status()).toBe(201);

  let releaseAccept!: () => void;
  const acceptGate = new Promise<void>((resolve) => {
    releaseAccept = resolve;
  });
  let acceptRequests = 0;
  let declineRequests = 0;
  await page.route('**/api/v1/invites/*/accept', async (route) => {
    acceptRequests += 1;
    await acceptGate;
    await route.continue();
  });
  await page.route('**/api/v1/invites/*/decline', async (route) => {
    declineRequests += 1;
    await route.continue();
  });

  try {
    await useSession(page, recipient);
    const feed = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        response.url().includes('/api/v1/invites')
    );
    await page.goto('/en/invites');
    await feed.catch(() => undefined);
    const card = page.getByTestId('invite-card').filter({ hasText: note }).first();
    await expect(card).toBeVisible({ timeout: 15_000 });
    const accept = card.getByRole('button', { name: 'Accept', exact: true });
    const acceptHandle = await accept.elementHandle();
    await accept.click();
    // The optimistic ACCEPTED state removes the decision row, so the opposite
    // decision is no longer reachable while the request is in flight. A native
    // click on the retained old element must not send a second PATCH either.
    await expect(card.getByRole('button', { name: 'Decline', exact: true })).toHaveCount(0);
    await acceptHandle!.evaluate((button) => (button as HTMLButtonElement).click());
    expect(acceptRequests, 'one accept request is in flight').toBe(1);
    expect(declineRequests, 'no opposite decision is possible').toBe(0);

    releaseAccept();
    await expect(card.getByText(/Accepted/)).toBeVisible({ timeout: 15_000 });
    expect(acceptRequests, 'the repeated accept is ignored').toBe(1);
    expect(declineRequests).toBe(0);
  } finally {
    for (const account of [sender, recipient]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
