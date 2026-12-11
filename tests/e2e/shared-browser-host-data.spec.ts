import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { API, PASSWORD, bearer, register } from './support/accounts';
import { verifyHost } from './verify-host';

/**
 * One browser, two tabs. The host signs out (or deletes the account) in the
 * second tab while the first still holds a filtered host card. The stale card
 * must become inert: no exact address, private details, guest list, Approve or
 * Decline. Holding the filtered feed response keeps that stale card on screen
 * instead of letting the reset happen to replace it before the assertion.
 */
async function signIn(page: Page, email: string) {
  await page.goto('/en/auth/login');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(PASSWORD);
  await page.locator('#main-content').getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/en\/events/, { timeout: 20_000 });
}

async function openEventFromSearch(page: Page, title: string) {
  const search = page.locator('#event-search');
  await expect(search).toBeVisible();
  const response = page.waitForResponse(
    (res) => {
      if (res.request().method() !== 'GET') return false;
      const url = new URL(res.url());
      return url.pathname === '/api/v1/events' && url.searchParams.get('q') === title;
    },
    { timeout: 20_000 }
  );
  await search.fill(title);
  expect((await response).status(), 'the filtered feed is real').toBe(200);

  const card = page.locator('article', { hasText: title }).first();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: title, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

async function expectHostDetail(
  dialog: Locator,
  values: { privateVenue: string; privateDetails: string; guestName: string }
) {
  await expect(dialog.getByText(values.privateVenue)).toBeVisible();
  await expect(dialog.getByText(values.privateDetails)).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Approved guests (0)' })).toBeVisible();
  await expect(dialog.getByText('1 request waiting')).toBeVisible();
  await expect(dialog.getByText(values.guestName)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Approve', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Decline', exact: true })).toBeVisible();
}

async function expectNoHostData(
  page: Page,
  dialog: Locator,
  values: { privateVenue: string; privateDetails: string; guestName: string }
) {
  await expect(dialog.getByText('Exact address')).toHaveCount(0);
  await expect(dialog.getByText('Private details')).toHaveCount(0);
  await expect(dialog.getByText(values.privateVenue)).toHaveCount(0);
  await expect(dialog.getByText(values.privateDetails)).toHaveCount(0);
  await expect(dialog.getByRole('heading', { name: /Approved guests/ })).toHaveCount(0);
  await expect(dialog.getByText(values.guestName)).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Decline', exact: true })).toHaveCount(0);
  await expect(page.getByText(values.privateVenue)).toHaveCount(0);
  await expect(page.getByText(values.privateDetails)).toHaveCount(0);
  await expect(page.getByText(values.guestName)).toHaveCount(0);
}

/**
 * Hold only the filtered feed request. The full public-feed refresh and any
 * event-detail refresh still pass through, so the session reset can finish.
 */
async function holdFilteredFeed(page: Page, title: string) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const held: string[] = [];
  const pattern = '**/api/v1/events**';
  const handler = async (route: Route) => {
    const url = new URL(route.request().url());
    if (
      route.request().method() === 'GET' &&
      url.pathname === '/api/v1/events' &&
      url.searchParams.get('q') === title
    ) {
      held.push(route.request().url());
      await gate;
      await route.continue().catch(() => undefined);
      return;
    }
    await route.continue();
  };
  await page.route(pattern, handler);
  return {
    held,
    release: async () => {
      release();
      await page.unroute(pattern, handler);
    },
  };
}

test('host logout and account deletion leave stale cards inert in a shared browser', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(150_000);

  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  const title = `Shared browser host ${stamp}`;
  const privateVenue = `Secret address ${stamp}`;
  const privateDetails = `Door code ${stamp}`;

  const host = await register(request, 'Shared browser host', { city: 'Stockholm' });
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
      startsAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
      city: 'Stockholm',
      venue: 'Public square, Stockholm',
      publicArea: 'Södermalm, Stockholm',
      privateVenue,
      privateDetails,
      imageUrl: '/assets/images/event-placeholder.png',
      description: '[PW] A public description for the shared-browser fixture.',
      joinPolicy: 'APPROVAL',
    },
  });
  expect(created.status(), 'create a private approval event').toBe(201);
  const event = (await created.json()).data as { id: string };

  const guest = await register(request, 'Shared browser guest');
  const rsvp = await request.post(`${API}/events/${event.id}/rsvp`, {
    headers: bearer(guest),
  });
  expect(rsvp.status()).toBe(200);
  expect((await rsvp.json()).data.rsvpStatus).toBe('PENDING');

  // The host signs in in tab A, then opens the full host detail.
  await signIn(page, host.user.email);
  let dialog = await openEventFromSearch(page, title);
  await expectHostDetail(dialog, { privateVenue, privateDetails, guestName: guest.user.name });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  // Tab B is the same browser context, so it shares the host session.
  const second = await context.newPage();
  await second.goto('/en/events');
  await expect(second.getByRole('button', { name: /Account menu/ })).toBeVisible();

  // Hold tab A's filtered refresh, sign out in tab B, then open the old card.
  const logoutHold = await holdFilteredFeed(page, title);
  await second.getByRole('button', { name: /Account menu/ }).click();
  await second.getByRole('button', { name: 'Log Out', exact: true }).click();
  await expect(second.getByRole('button', { name: 'Sign In', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign In', exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect.poll(() => logoutHold.held.length, { timeout: 20_000 }).toBeGreaterThan(0);

  const staleAfterLogout = page.locator('article', { hasText: title }).first();
  await expect(staleAfterLogout).toBeVisible();
  await staleAfterLogout.getByRole('button', { name: title, exact: true }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expectNoHostData(page, dialog, {
    privateVenue,
    privateDetails,
    guestName: guest.user.name,
  });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await logoutHold.release();

  // Sign in again, prove the host view is back, then delete in tab B.
  await signIn(page, host.user.email);
  dialog = await openEventFromSearch(page, title);
  await expectHostDetail(dialog, { privateVenue, privateDetails, guestName: guest.user.name });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  const deleteHold = await holdFilteredFeed(page, title);
  await second.goto('/en/profile');
  await second.getByRole('button', { name: 'Delete my account', exact: true }).click();
  const deleteDialog = second.getByRole('dialog', { name: 'Delete the account?' });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByLabel('Password', { exact: true }).fill(PASSWORD);
  const deleted = second.waitForResponse(
    (response) =>
      response.request().method() === 'DELETE' &&
      new URL(response.url()).pathname === '/api/v1/users/me'
  );
  await deleteDialog.getByRole('button', { name: 'Delete permanently' }).click();
  expect((await deleted).status(), 'the browser deletes the host account').toBe(200);
  await expect(second.getByRole('button', { name: 'Sign In', exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('button', { name: 'Sign In', exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect.poll(() => deleteHold.held.length, { timeout: 20_000 }).toBeGreaterThan(0);

  const staleAfterDeletion = page.locator('article', { hasText: title }).first();
  await expect(staleAfterDeletion).toBeVisible();
  await staleAfterDeletion.getByRole('button', { name: title, exact: true }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expectNoHostData(page, dialog, {
    privateVenue,
    privateDetails,
    guestName: guest.user.name,
  });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await deleteHold.release();

  await second.close();
});
