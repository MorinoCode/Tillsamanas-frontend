import { expect, test, type Page, type Route } from '@playwright/test';
import { API, PASSWORD } from './support/accounts';
import { serverNow } from './support/clock';
import { API_BASE, COOKIE_URL as REFRESH_URL, WEB_ORIGIN } from './support/cookie-matrix';
import { waitForLoginHydration } from './support/hydration';

/**
 * Flag-on browser proof for the cross-tab refresh race.
 *
 * Two pages in one browser context share the `tills_refresh` cookie. Both are
 * signed in, then each page sends a raw `POST /auth/refresh`; a route barrier
 * holds both requests until both are in flight, so each carries the *same*
 * pre-rotation cookie. Before the rotation grace existed, one request rotated,
 * the other got 401 and cleared the shared cookie, signing both tabs out.
 *
 * The requests are raw `fetch` calls on purpose: the production client
 * serialises refreshes with a Web Lock, which would hide the server race. The
 * lock and BroadcastChannel are covered by `website/tests/unit/api.test.ts`.
 *
 * Run with playwright.cookie.config.ts against an API with
 * AUTH_REFRESH_COOKIE=1 and a web build with no cookie flag (the API capability
 * selects the mode), same as auth-cookie.spec.ts. Export
 * REFRESH_ROTATION_GRACE_SECONDS with the value
 * the API runs with: the final reload waits past that window to prove the
 * cookie holds the *current* token, not the previous one kept alive by grace.
 * The spec then replays that pre-rotation token, which by now is two
 * generations old, and expects the family to be revoked.
 */
type RefreshResult = { status: number; body: any };

async function refreshFromPage(page: Page): Promise<RefreshResult> {
  return page.evaluate(async (url) => {
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'fetch' },
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  }, REFRESH_URL);
}

test('two tabs refreshing at once keep one live session', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(150_000);
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const email = `pw.cross-tab.${stamp}@example.test`;
  const name = `PW Cross Tab ${stamp}`;

  const registered = await request.post(`${API}/auth/register`, {
    data: {
      email,
      password: PASSWORD,
      name,
      age: 30,
      city: 'Stockholm',
      interests: ['Coffee / Fika'],
      lang: 'en',
      acceptGuidelines: true,
    },
  });
  expect(registered.status(), 'register a throwaway member').toBe(201);

  const profile = page.getByRole('button', { name: new RegExp(name) });
  await page.goto('/en/auth/login');
  await waitForLoginHydration(page);
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(PASSWORD);
  await page
    .locator('#main-content')
    .getByRole('button', { name: 'Sign In', exact: true })
    .click();
  await expect(profile).toBeVisible({ timeout: 20_000 });

  // The second tab restores its session from the shared HttpOnly cookie alone.
  const second = await context.newPage();
  await second.goto('/en/events');
  const secondProfile = second.getByRole('button', { name: new RegExp(name) });
  await expect(secondProfile).toBeVisible({ timeout: 20_000 });

  const cookieBefore = (await context.cookies(REFRESH_URL)).find(
    (cookie) => cookie.name === 'tills_refresh'
  );
  expect(cookieBefore, 'the refresh cookie was not set').toBeTruthy();

  // Hold refresh requests until both pages have sent one. The second request
  // therefore carries the pre-rotation cookie, which is the real race.
  const intercepted: string[] = [];
  let waiting: Route[] = [];
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const batch = waiting;
    waiting = [];
    for (const route of batch) void route.continue();
  };
  await context.route('**/api/v1/auth/refresh', async (route) => {
    if (released) {
      await route.continue();
      return;
    }
    intercepted.push(route.request().url());
    waiting.push(route);
    if (waiting.length >= 2) release();
  });

  let first: RefreshResult;
  let secondResult: RefreshResult;
  const bothRefresh = Promise.all([refreshFromPage(page), refreshFromPage(second)]);
  // A failed barrier poll must not leave an unhandled rejection while the
  // context closes with one request still pending.
  void bothRefresh.catch(() => undefined);
  try {
    // This poll is also the safety valve: if one tab never sends its request,
    // the assertion fails and the finally block releases every held route.
    await expect
      .poll(() => intercepted.length, {
        message: 'both tabs must reach the refresh barrier',
        timeout: 10_000,
      })
      .toBeGreaterThanOrEqual(2);
    [first, secondResult] = await bothRefresh;
  } finally {
    release();
    await context.unroute('**/api/v1/auth/refresh');
  }

  expect(intercepted.length, 'both tabs must reach the barrier').toBeGreaterThanOrEqual(2);
  expect(first.status, 'the first tab must not be rejected').toBe(200);
  expect(secondResult.status, 'the second tab must not be rejected').toBe(200);
  expect(first.body?.data?.token).toBeTruthy();
  expect(secondResult.body?.data?.token).toBeTruthy();
  // Cookie-mode responses never hand the long-lived token to JavaScript.
  expect(first.body?.data?.refreshToken).toBeUndefined();
  expect(secondResult.body?.data?.refreshToken).toBeUndefined();

  // Neither tab was signed out by the race, and the shared cookie survived.
  await expect(profile).toBeVisible();
  await expect(secondProfile).toBeVisible();
  const cookieAfter = (await context.cookies(REFRESH_URL)).find(
    (cookie) => cookie.name === 'tills_refresh'
  );
  expect(cookieAfter, 'the race cleared the refresh cookie').toBeTruthy();
  expect(cookieAfter!.value).not.toBe(cookieBefore!.value);
  expect(cookieAfter!.httpOnly).toBe(true);
  expect(cookieAfter!.secure).toBe(true);
  expect(cookieAfter!.path).toBe('/api/v1/auth');
  // WebKit's jar reports SameSite=None for a Strict cookie on localhost;
  // auth-cookie.spec.ts asserts the raw Set-Cookie header instead.

  for (const tab of [page, second]) {
    const storage = await tab.evaluate(() => ({
      local: Object.fromEntries(Object.entries(localStorage)),
      session: Object.fromEntries(Object.entries(sessionStorage)),
    }));
    expect(storage.local.tills_token).toBeUndefined();
    expect(storage.local.tills_refresh).toBeUndefined();
    expect(storage.session.tills_token).toBeUndefined();
    expect(storage.session.tills_refresh).toBeUndefined();
  }

  // Poll the API clock past the grace window. If the jar had ended up with the
  // *previous* token, this reload would fail; a current token refreshes normally.
  const graceSeconds = Number(process.env.REFRESH_ROTATION_GRACE_SECONDS || '30');
  const observedAt = await serverNow(request);
  const graceDeadline = observedAt + (graceSeconds + 1) * 1000;
  await expect
    .poll(() => serverNow(request), {
      message: 'the API clock must pass the refresh grace window',
      timeout: (graceSeconds + 15) * 1000,
      intervals: [250, 500, 1_000],
    })
    .toBeGreaterThan(graceDeadline);
  const afterGrace = page.waitForResponse(
    (response) => response.url() === REFRESH_URL && response.request().method() === 'POST'
  );
  await page.reload();
  expect((await afterGrace).status(), 'the cookie is no longer the current token').toBe(200);
  await expect(profile).toBeVisible({ timeout: 20_000 });

  // The reload rotated T1 to T2, so the pre-race token captured above is two
  // generations old. Replaying it is the attack the grace must not excuse: the
  // family is revoked even though the attacker never held the current token.
  const replay = await request.post(REFRESH_URL, {
    headers: {
      Cookie: `tills_refresh=${cookieBefore!.value}`,
      Origin: WEB_ORIGIN,
      'X-Requested-With': 'fetch',
    },
  });
  expect(replay.status(), 'a retired two-generations-old token must be rejected').toBe(401);
  const revoked = await refreshFromPage(page);
  expect(revoked.status, 'the live cookie must stop working after reuse').toBe(401);

  await second.close();
});
