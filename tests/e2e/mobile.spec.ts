import { expect, test } from '@playwright/test';
import { API, type Account, bearer, deleteAccounts, register, useSession } from './support/accounts';
import { createEventFixture, searchEventCard } from './support/events';
import { enrollModerator, moderatorSession, reauthenticate } from './support/moderator';
import { verifyHost } from './verify-host';

/**
 * These specs run only in the Pixel 7 (Chromium) and iPhone 13 (WebKit)
 * projects. They cover the surfaces that the desktop suite cannot see: the
 * fixed bottom navigation, the onboarding overlay at phone width, and the
 * event detail dialog's fit inside a phone viewport.
 */

test('the authenticated bottom navigation fits the phone and switches screens', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const accounts: Account[] = [];
  try {
    const member = await register(request, 'Mobile nav', { city: 'Stockholm' });
    accounts.push(member);
    await useSession(page, member);
    await page.goto('/en/events');

    // The boot request must finish before asserting member-only navigation; a
    // loaded API can take longer than the generic assertion timeout.
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
      timeout: 15_000,
    });
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav).toBeVisible({ timeout: 10_000 });
    for (const label of ['Events', 'Nearby', 'Invites', 'Chat', 'Profile']) {
      await expect(nav.getByRole('link', { name: new RegExp(label) })).toBeVisible();
    }

    const viewport = page.viewportSize();
    const box = await nav.boundingBox();
    expect(viewport).not.toBeNull();
    expect(box).not.toBeNull();
    // A fixed bottom bar, not a desktop nav that happens to wrap.
    expect(box!.y + box!.height).toBeGreaterThan(viewport!.height - 80);
    expect(box!.width).toBeLessThanOrEqual(viewport!.width + 1);

    await nav.getByRole('link', { name: /Nearby/ }).click();
    await expect(page).toHaveURL(/\/en\/nearby$/);
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: /Chat/ })
      .click();
    await expect(page).toHaveURL(/\/en\/chat$/);
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('the mobile menu navigates and the narrow notification panel closes with focus', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const accounts: Account[] = [];
  try {
    const member = await register(request, 'Mobile blockers', { city: 'Stockholm' });
    accounts.push(member);
    const sender = await register(request, 'Mobile notification sender', {
      city: 'Stockholm',
    });
    accounts.push(sender);

    // A real plan invite is a normal product action and creates the recipient's
    // INVITE_RECEIVED notification. No row insert or route stub is needed.
    const invited = await request.post(`${API}/invites`, {
      headers: bearer(sender),
      data: {
        recipientId: member.user.id,
        type: 'PLAN',
        planType: 'Coffee / Fika',
        planWhen: 'This weekend',
        planLocation: 'Drop Coffee, Stockholm',
        planNote: 'Phone notification row',
      },
    });
    expect(invited.status(), 'the real invite creates a notification').toBe(201);

    await useSession(page, member);
    await page.goto('/en/events');
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
      timeout: 15_000,
    });

    // The hamburger opens a real disclosure and a real route change closes it.
    const openButton = page.getByRole('button', { name: 'Open menu' });
    await openButton.click();
    const menu = page.locator('#mobile-menu');
    await expect(menu).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    await menu.getByRole('link', { name: /Profile/ }).click();
    await expect(page).toHaveURL(/\/en\/profile$/);
    await expect(menu).toHaveCount(0);

    // Reopening and pressing Escape returns focus to the trigger.
    const reopen = page.getByRole('button', { name: 'Open menu' });
    await reopen.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(reopen).toBeFocused();

    // The bell is a disclosure too. Its panel must fit the narrow viewport and
    // show the real notification row without clipping it. Escape must return
    // focus to the bell.
    const bell = page.getByRole('button', { name: 'Notifications' });
    await bell.click();
    const panel = page.locator('#notifications-panel');
    await expect(panel).toBeVisible();
    await expect(bell).toHaveAttribute('aria-expanded', 'true');
    const notification = panel.getByRole('link', { name: new RegExp(sender.user.name) });
    await expect(notification, 'the real invite notification row is rendered').toHaveCount(1);
    await expect(notification).toContainText('invited you');

    const viewport = page.viewportSize()!;
    const panelBox = await panel.boundingBox();
    const rowBox = await notification.boundingBox();
    expect(panelBox).not.toBeNull();
    expect(rowBox).not.toBeNull();
    expect(panelBox!.x).toBeGreaterThanOrEqual(0);
    expect(panelBox!.y).toBeGreaterThanOrEqual(0);
    expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(panelBox!.y + panelBox!.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(rowBox!.x).toBeGreaterThanOrEqual(panelBox!.x - 1);
    expect(rowBox!.x + rowBox!.width).toBeLessThanOrEqual(panelBox!.x + panelBox!.width + 1);
    expect(rowBox!.y).toBeGreaterThanOrEqual(panelBox!.y - 1);
    expect(rowBox!.y + rowBox!.height).toBeLessThanOrEqual(
      panelBox!.y + panelBox!.height + 1
    );

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(bell).toBeFocused();
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('the auth dialog and registration onboarding fit a phone without horizontal overflow', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const accounts: Account[] = [];
  try {
    await page.goto('/en');
    // The hero CTA is the phone-width entry point; the header copy can sit under
    // the full-bleed hero artwork at this viewport.
    await page.getByRole('button', { name: 'Sign In' }).last().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const viewport = page.viewportSize()!;
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox).not.toBeNull();
    expect(dialogBox!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(dialogBox!.x).toBeGreaterThanOrEqual(0);

    await dialog.getByRole('button', { name: 'Create account' }).click();
    const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
    const email = `pw.mobile.${stamp}@example.test`;
    await dialog.getByLabel(/full name/i).fill('Mobile Onboarding');
    await dialog.getByLabel(/^age$/i).fill('28');
    await dialog.getByLabel(/e-?mail/i).fill(email);
    await dialog.getByLabel(/^password$/i).fill('Playwright-pass1!');
    await dialog.getByRole('checkbox').check();
    const registered = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/register'
    );
    await dialog.getByRole('button', { name: 'Create account' }).last().click();
    const registration = await registered;
    expect(registration.status(), 'the phone registration is stored').toBe(201);
    const created = (await registration.json()).data as Account;
    accounts.push({ ...created, user: { ...created.user, email } });

    const onboarding = page.getByRole('heading', { name: 'Complete Your Profile', exact: true });
    await expect(onboarding).toBeVisible({ timeout: 10_000 });
    const panel = page.locator('div.fixed.inset-0').filter({ has: onboarding }).first();
    const panelBox = await panel.boundingBox();
    expect(panelBox).not.toBeNull();
    expect(panelBox!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1
      )
    ).toBe(true);

    await panel.locator('select').selectOption('Stockholm');
    await panel.getByRole('button', { name: 'Coffee / Fika' }).click();
    await panel.getByRole('button', { name: 'Next' }).click();
    await panel.getByRole('button', { name: 'Next' }).click();
    await panel.getByRole('button', { name: 'Done & Get Started' }).click();
    await expect(onboarding).toBeHidden({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('an event detail dialog fits the phone viewport and closes with Escape', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const accounts: Account[] = [];
  try {
    const member = await register(request, 'Mobile detail', { city: 'Stockholm' });
    accounts.push(member);
    await useSession(page, member);
    await page.goto('/en/events');
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
      timeout: 15_000,
    });

    // Read the title from the rendered feed, not from a separate API request:
    // another spec can add a newer row between the two reads.
    const card = page.locator('article').filter({ has: page.locator('h3 button') }).first();
    if ((await card.count()) === 0) {
      test.skip(true, 'no public event exists');
    }
    const title = (await card.locator('h3 button').innerText()).trim();
    await card.getByRole('button', { name: title, exact: true }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const viewport = page.viewportSize()!;
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible();

    // Press Escape on the dialog itself: the shell listens on document, and this
    // removes the race with its delayed focus move under a loaded worker.
    await dialog.press('Escape');
    await expect(dialog).toHaveCount(0);
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a phone member sees the full-event refusal after the last place is taken', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await register(request, 'Mobile refusal host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
    const first = await register(request, 'Mobile refusal first', { city: 'Stockholm' });
    accounts.push(first);
    const second = await register(request, 'Mobile refusal second', { city: 'Stockholm' });
    accounts.push(second);
    const title = `Full refusal fixture ${Date.now()}`;
    // The host is an approved attendee. The second guest takes the one free
    // place after the first guest's phone has already rendered the card.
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
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a private calendar downloads on a phone with private cache headers', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await register(request, 'Mobile calendar host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
    const title = `Private calendar ${Date.now()}`;
    const privateVenue = `Private venue ${Date.now()}`;
    const privateDetails = `Door code ${Date.now()}`;
    const event = await createEventFixture(request, host, title, {
      venue: 'Public square, Stockholm',
      publicArea: 'Södermalm, Stockholm',
      privateVenue,
      privateDetails,
    });

    await useSession(page, host);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await card.getByRole('button', { name: title, exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toBeVisible();
    await expect(detail.getByText(privateVenue)).toBeVisible({ timeout: 15_000 });

    const calendar = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/v1/events/${event.id}/calendar.ics`
    );
    await detail.getByRole('button', { name: 'Add to calendar (ICS)' }).click();
    const answer = await calendar;
    expect(answer.status(), 'the phone downloads the calendar').toBe(200);
    expect(answer.headers()['content-type']).toContain('text/calendar');
    expect(answer.headers()['cache-control']).toBe('private, no-store');
    expect((await answer.body()).toString('utf8')).toContain(privateVenue);
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a phone stale card cannot RSVP to a hidden event', async ({ page, request }) => {
  test.setTimeout(240_000);
  const accounts: Account[] = [];
  let eventId = '';
  let moderatorToken = '';
  try {
    const host = await register(request, 'Mobile hidden host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
    const guest = await register(request, 'Mobile hidden guest', { city: 'Stockholm' });
    accounts.push(guest);
    const title = `Hidden RSVP fixture ${Date.now()}`;
    const event = await createEventFixture(request, host, title);
    eventId = event.id;

    // A dropped realtime socket leaves the already-rendered card visible, as it
    // would after a phone loses connectivity; the RSVP still goes to the API.
    await page.route('**/socket.io/**', (route) => route.abort());
    await page.routeWebSocket(/socket\.io/, (socket) => socket.close());
    await useSession(page, guest);
    const initialFeed = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        response.request().method() === 'GET' &&
        url.pathname.replace(/\/$/, '') === '/api/v1/events' &&
        !url.searchParams.has('q')
      );
    });
    await page.goto('/en/events');
    // The member snapshot replaces the server-rendered feed. Let it land before
    // searching, or a slow snapshot can later overwrite the filtered list and
    // detach the card between the visibility check and the click.
    await initialFeed;
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
      timeout: 15_000,
    });
    const searched = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        response.request().method() === 'GET' &&
        url.pathname.replace(/\/$/, '') === '/api/v1/events' &&
        url.searchParams.get('q') === title
      );
    });
    const card = await searchEventCard(page, title);
    await searched;
    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();

    const moderator = enrollModerator('hidden-rsvp');
    moderatorToken = await moderatorSession(request, moderator);
    await reauthenticate(request, moderatorToken, moderator);
    const hidden = await request.post(`${API}/moderation/events/${eventId}/hide`, {
      headers: { authorization: `Bearer ${moderatorToken}` },
      data: { reason: 'mobile stale-card refusal proof' },
    });
    expect(hidden.status(), 'the moderator hides the event').toBe(200);
    await expect(card).toBeVisible();

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/events/${eventId}/rsvp`
    );
    await join.click();
    const answer = await refused;
    expect(answer.status(), 'a hidden event answers 404').toBe(404);
    expect(await answer.json()).toMatchObject({ code: 'EVENT_NOT_FOUND' });
    await expect(
      page.getByText('This event is not available.').first()
    ).toBeVisible({ timeout: 10_000 });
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
