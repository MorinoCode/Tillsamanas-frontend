import { expect, test, type APIRequestContext } from '@playwright/test';
import { stockholmEventEnd, stockholmWallTimeToIso } from '../../lib/time';
import { searchEventCard } from './support/events';
import { enrollModerator, moderatorSession, reauthenticate } from './support/moderator';
import { verifyHost } from './verify-host';

/**
 * The old form asked for a free-text date ("28 Nov · Fri · 19:00") and the card
 * printed that string verbatim, so a Swedish or Persian page showed English.
 * This walks the real form: native date/time inputs, a Stockholm wall-clock
 * instant stored as startsAt, and a card rendered by Intl in the page language.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';
const HOST_PASSWORD = 'Playwright-pass1!';

async function hostAccount(request: APIRequestContext) {
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  let register;
  try {
    register = await request.post(`${API}/auth/register`, {
      data: {
        email: `pw.host.${stamp}@example.test`,
        password: HOST_PASSWORD,
        name: 'Playwright Host',
        city: 'Stockholm',
        interests: ['Coffee / Fika'],
        age: 31,
        lang: 'en',
        acceptGuidelines: true,
      },
    });
  } catch {
    test.skip(true, 'API is not running; start the backend to test real data');
    throw new Error('unreachable');
  }
  test.skip(register.status() !== 201, 'API is not running; start the backend to test real data');
  const payload = (await register.json()).data as {
    token: string;
    refreshToken: string;
  };
  const verified = await verifyHost(request, payload.token);
  test.skip(
    !verified,
    'hosting requires a confirmed email; run the API with MAIL_TRANSPORT=file and set MAIL_DIR'
  );
  return { ...payload, stamp };
}

test('hosting uses real date/time pickers and renders the date in the page language', async ({
  page,
  request,
  browser,
}) => {
  const { token, refreshToken, stamp } = await hostAccount(request);

  const eventWriteBodies: any[] = [];
  page.on('request', (req) => {
    if (!['POST', 'PATCH'].includes(req.method())) return;
    const path = new URL(req.url()).pathname;
    if (!/\/api\/v1\/events(?:\/[^/]+)?$/.test(path)) return;
    try {
      eventWriteBodies.push(req.postDataJSON());
    } catch {
      // Not every write has a JSON body; the two form writes do.
    }
  });

  await page.addInitScript(
    ([access, refresh]) => {
      window.localStorage.setItem('tills_token', access);
      window.localStorage.setItem('tills_refresh', refresh);
    },
    [token, refreshToken]
  );

  await page.goto('/en/events');
  const openHost = page.getByRole('button', { name: /host a new event/i }).first();
  await expect(openHost).toBeVisible();
  await openHost.click();

  const dialog = page.getByRole('dialog', { name: /host event/i });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('input[type="date"]')).toBeVisible();
  await expect(dialog.locator('input[type="time"]').first()).toBeVisible();
  await expect(dialog.getByText(/stockholm time/i)).toBeVisible();
  await expect(dialog.getByLabel(/image url \(optional\)/i)).toBeVisible();

  const title = `Picker gathering ${stamp}`;
  const date = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  await dialog.getByLabel(/event title/i).fill(title);
  await dialog.getByLabel(/^date$/i).fill(date);
  await dialog.getByLabel(/start time/i).fill('19:00');
  // An end before the start on the clock is tomorrow, not a discarded field.
  await dialog.getByLabel(/end time \(optional\)/i).fill('01:00');
  await expect(dialog.getByText(/ends the next day/i)).toBeVisible();
  await dialog.getByLabel(/area \/ public place/i).fill('Drop Coffee, Stockholm');
  await dialog
    .getByLabel(/^description$/i)
    .fill('[PW] Created through the real date and time pickers.');

  const createResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname.endsWith('/api/v1/events')
  );
  await dialog.getByRole('button', { name: /publish event/i }).click();
  await expect(dialog).toBeHidden();
  const createdEventId = (await (await createResponse).json()).data.id as string;
  expect(eventWriteBodies[0]).toMatchObject({ privateVenue: null, privateDetails: null });

  // The card is rendered from startsAt via Intl, not from a stored display
  // string: the English page must show an English month and the local time.
  const card = await searchEventCard(page, title);
  await expect(card.getByText(/19:00/)).toBeVisible();
  // Target the date stat specifically, not the title button.
  await expect(
    card
      .locator('.rmc-inkl .rmc-sv')
      .filter({ hasText: /Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/i })
  ).toBeVisible();

  // The stored endsAt must be the next day's 01:00, not dropped and not a
  // same-day instant before the start.
  await card.getByRole('button', { name: title, exact: true }).click();
  const detail = page.getByRole('dialog');
  await expect(detail.getByText(/^Ends:/i)).toBeVisible();
  await expect(detail.getByText(/01:00/)).toBeVisible();

  // The real form always sends privateVenue/privateDetails, as null when the
  // optional fields are empty. Prove both create and the later clear path,
  // rather than a hand-written payload that simply omits the fields.
  const privateAddress = 'Södermalm 99, gate 7';
  await detail.getByRole('button', { name: /^edit$/i }).click();
  const edit = page.getByRole('dialog', { name: /host event/i });
  await edit.getByLabel(/exact address/i).fill(privateAddress);
  await edit.getByLabel(/private details/i).fill('Ring twice');
  await edit.getByRole('button', { name: /save changes/i }).click();
  await expect(edit).toBeHidden();
  // Saving must leave the feed uncovered; a late detail refresh used to reopen
  // its scrim and intercept the next card click under load.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(eventWriteBodies[1]).toMatchObject({
    privateVenue: privateAddress,
    privateDetails: 'Ring twice',
  });

  await card.getByRole('button', { name: title, exact: true }).click();
  const hostDetail = page.getByRole('dialog');
  await expect(hostDetail.getByText(privateAddress)).toBeVisible();
  await hostDetail.getByRole('button', { name: /^edit$/i }).click();
  const clearEdit = page.getByRole('dialog', { name: /host event/i });
  await expect(clearEdit.getByLabel(/exact address/i)).toHaveValue(privateAddress);
  await clearEdit.getByLabel(/exact address/i).click();
  await clearEdit.getByLabel(/exact address/i).press('Control+a');
  await clearEdit.getByLabel(/exact address/i).press('Backspace');
  await clearEdit.getByLabel(/private details/i).click();
  await clearEdit.getByLabel(/private details/i).press('Control+a');
  await clearEdit.getByLabel(/private details/i).press('Backspace');
  await expect(clearEdit.getByLabel(/exact address/i)).toHaveValue('');
  await expect(clearEdit.getByLabel(/private details/i)).toHaveValue('');
  await clearEdit.getByRole('button', { name: /save changes/i }).click();
  await expect(clearEdit).toBeHidden();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(eventWriteBodies[2]).toMatchObject({ privateVenue: null, privateDetails: null });

  await card.getByRole('button', { name: title, exact: true }).click();
  const liveDetail = page.getByRole('dialog');
  await expect(liveDetail.getByText(privateAddress)).toHaveCount(0);

  // A second real browser proves the member-facing notification surface, not
  // just the API: the title arrives after a title-free socket invalidation,
  // and disappears from the open bell when moderation hides the event.
  const guestStamp = `${stamp}g`;
  const guestRegister = await request.post(`${API}/auth/register`, {
    data: {
      email: `pw.guest.${guestStamp}@example.test`,
      password: HOST_PASSWORD,
      name: 'Playwright Guest',
      city: 'Stockholm',
      interests: ['Coffee / Fika'],
      age: 29,
      lang: 'en',
      acceptGuidelines: true,
    },
  });
  expect(guestRegister.status()).toBe(201);
  const guestAuth = (await guestRegister.json()).data as {
    user: { id: string };
    token: string;
    refreshToken: string;
  };
  const guestRsvp = await request.post(`${API}/events/${createdEventId}/rsvp`, {
    headers: { authorization: `Bearer ${guestAuth.token}` },
  });
  expect(guestRsvp.status()).toBe(200);
  if ((await guestRsvp.json()).data.rsvpStatus === 'PENDING') {
    const approved = await request.post(
      `${API}/events/${createdEventId}/attendees/${guestAuth.user.id}/approve`,
      { headers: { authorization: `Bearer ${token}` } }
    );
    expect(approved.status()).toBe(200);
  }

  const guestContext = await browser.newContext();
  const guestPage = await guestContext.newPage();
  await guestPage.addInitScript(
    ([access, refresh]) => {
      window.localStorage.setItem('tills_token', access);
      window.localStorage.setItem('tills_refresh', refresh);
    },
    [guestAuth.token, guestAuth.refreshToken]
  );
  await guestPage.goto('/en/events');
  const guestBell = guestPage.getByRole('button', { name: 'Notifications' });
  await expect(guestBell).toBeVisible();

  const notificationTitle = `Realtime notice ${stamp}`;
  const updateResponse = await request.patch(`${API}/events/${createdEventId}`, {
    headers: { authorization: `Bearer ${token}` },
    data: { title: notificationTitle },
  });
  expect(updateResponse.status()).toBe(200);
  await guestBell.click();
  const notificationText = guestPage.getByText(`“${notificationTitle}” changed`);
  await expect(notificationText).toBeVisible({ timeout: 5_000 });
  // Restore the fixture's original title before the moderation phase so the
  // host-page card locator keeps referring to the same event.
  const revertTitle = await request.patch(`${API}/events/${createdEventId}`, {
    headers: { authorization: `Bearer ${token}` },
    data: { title },
  });
  expect(revertTitle.status()).toBe(200);

  // A client already viewing the event must react to the moderation socket
  // signal, without a page reload. This test owns its moderator enrollment, so
  // the sign-in and the step-up re-authentication never wait on a TOTP window.
  const moderator = enrollModerator('event-time');
  const modToken = await moderatorSession(request, moderator);
  await reauthenticate(request, modToken, moderator);
  const hide = await request.post(`${API}/moderation/events/${createdEventId}/hide`, {
    headers: { authorization: `Bearer ${modToken}` },
    data: { reason: 'browser socket proof' },
  });
  expect(hide.status()).toBe(200);
  await expect(liveDetail).toBeHidden({ timeout: 5_000 });
  await expect(page.locator('article', { hasText: title })).toHaveCount(0);
  await expect(notificationText).toHaveCount(0, { timeout: 5_000 });

  const restore = await request.post(`${API}/moderation/events/${createdEventId}/restore`, {
    headers: { authorization: `Bearer ${modToken}` },
  });
  expect(restore.status()).toBe(200);
  await expect(card).toBeVisible({ timeout: 5_000 });

  await guestContext.close();
  const guestCleanup = await request.delete(`${API}/users/me`, {
    headers: { authorization: `Bearer ${guestAuth.token}` },
    data: { password: HOST_PASSWORD, lang: 'en' },
  });
  expect(guestCleanup.status()).toBe(200);

  // Leave no test account or realistic-looking event in the shared database.
  const cleanup = await request.delete(`${API}/users/me`, {
    headers: { authorization: `Bearer ${token}` },
    data: { password: HOST_PASSWORD, lang: 'en' },
  });
  expect(cleanup.status()).toBe(200);
});

test('the public feed never shows an event that has already ended', async ({ request }) => {
  let feed;
  try {
    feed = await request.get(`${API}/events?limit=100&_=${Date.now()}`);
  } catch {
    test.skip(true, 'API is not running; start the backend to test real data');
    return;
  }
  test.skip(feed.status() !== 200, 'API is not running; start the backend to test real data');

  const rows = (await feed.json()).data as Array<{ startsAt: string; endsAt: string | null }>;
  const now = Date.now();
  for (const row of rows) {
    const startsAt = new Date(row.startsAt).getTime();
    const endsAt = row.endsAt ? new Date(row.endsAt).getTime() : null;
    // Upcoming means "not finished yet": starting soon, or already running.
    const stillUpcoming = startsAt > now || (endsAt !== null && endsAt > now);
    expect(
      stillUpcoming,
      `event ${row.startsAt} has already ended but appeared in the upcoming feed`
    ).toBe(true);
  }
});

test('Stockholm wall-clock conversion rejects a DST gap and ends after midnight tomorrow', () => {
  // 2027-03-28 02:30 does not exist: Stockholm clocks jump 02:00 -> 03:00.
  expect(stockholmWallTimeToIso('2027-03-28', '02:30')).toBeNull();
  expect(stockholmWallTimeToIso('2027-03-28', '03:30')).toBe('2027-03-28T01:30:00.000Z');
  // 21:00 -> 01:00 belongs to the next day, never before its own start.
  expect(stockholmEventEnd('2027-06-01', '21:00', '01:00')).toBe('2027-06-01T23:00:00.000Z');
  // A same-day end stays on the same day (21:00 CEST = 19:00Z).
  expect(stockholmEventEnd('2027-06-01', '19:00', '21:00')).toBe('2027-06-01T19:00:00.000Z');
});
