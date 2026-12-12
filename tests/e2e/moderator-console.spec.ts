import AxeBuilder from '@axe-core/playwright';
import { expect, request as requestFactory, test, type APIResponse } from '@playwright/test';
import { API, bearer, register } from './support/accounts';
import { waitForAppealToken } from './support/mail';
import {
  CONSOLE_URL,
  MODERATOR_COOKIE_NAME,
  enrollModerator,
  moderatorSession,
  reauthenticate,
  reauthenticateInConsole,
  signInToConsole,
  useConsoleSession,
} from './support/moderator';

/**
 * The moderator console is a static HTML/CSS/JS shell served by the API at
 * /api/v1/moderation/console, not a Next.js page: the moderation IP allowlist
 * must see the operator's address. These tests drive the real DOM the operator
 * uses. Every fixture account uses @example.test and is removed by teardown.
 */
const HOSTILE_REPORT =
  '<img src=x onerror="window.__xss=1"> & "quoted" <script>window.__xss=2</script>';
const HOSTILE_APPEAL =
  '<svg onload="window.__xss=3"></svg> appeal <b>text</b> & "quoted"';

test('signs in through the MFA transition, switches tabs, and renders hostile data inert', async ({
  page,
  request,
}) => {
  const moderator = enrollModerator('console-signin');
  const reporter = await register(request, 'Console reporter');
  const target = await register(request, 'Console target');
  const report = await request.post(`${API}/reports`, {
    headers: bearer(reporter),
    data: {
      targetType: 'PROFILE',
      targetId: target.user.id,
      reason: 'HARASSMENT',
      details: HOSTILE_REPORT,
    },
  });
  expect(report.status(), 'seed one pending report').toBe(201);
  const reportId = (await report.json()).data.id as string;

  await signInToConsole(page, moderator);
  await expect(page.locator('#who')).toContainText('Playwright moderator');
  await expect(page.locator('#login')).toBeHidden();

  // The password step alone must never mint a session or show the app.
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#stats')).toContainText('Pending');
  await expect(page.locator('#tabs [aria-current="page"]')).toHaveText('Newest');

  for (const [label, header] of [
    ['Unread', 'When'],
    ['Urgent', 'When'],
    ['Overdue', 'When'],
    ['Host reviews', 'Member'],
    ['Appeals', 'Reason'],
    ['Sign-ins', 'Event'],
    ['Sessions', 'Current'],
  ] as const) {
    const tab = page.getByRole('button', { name: label, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#list-head')).toContainText(header);
  }

  // A deep link is the alert-email path into a report.
  await page.goto(`${CONSOLE_URL}?report=${reportId}`);
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#detail-title')).toHaveText(`Report ${reportId}`);
  const meta = page.locator('#detail-meta');
  await expect(meta).toContainText('Details');
  await expect(meta).toContainText(HOSTILE_REPORT);

  // Text nodes only: no element from the reported content may be parsed, and
  // neither inline event handler may run.
  await expect(meta.locator('img')).toHaveCount(0);
  await expect(meta.locator('script')).toHaveCount(0);
  await expect(meta.locator('svg')).toHaveCount(0);
  expect(await page.evaluate(() => (window as { __xss?: number }).__xss)).toBeUndefined();

  // A failed refresh must replace the old counts instead of leaving them
  // looking current. Mark read performs its own summary refresh.
  await page.route('**/api/v1/moderation/stats', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ success: false, message: 'summary unavailable' }),
    })
  );
  await page.getByRole('button', { name: 'Mark read', exact: true }).click();
  await expect(page.locator('#detail-status')).toContainText('Marked read.');
  await expect(page.locator('#stats')).toContainText('Summary unavailable');

  // Stats is only a summary. A network failure must not prevent the same
  // alert-email deep link from opening the report.
  await page.unroute('**/api/v1/moderation/stats');
  await page.route('**/api/v1/moderation/stats', (route) => route.abort());
  await page.goto(`${CONSOLE_URL}?report=${reportId}`);
  await expect(page.locator('#detail-title')).toHaveText(`Report ${reportId}`);
  await expect(page.locator('#detail-status')).toHaveText('');
  await expect(meta).toContainText(HOSTILE_REPORT);
  await expect(meta.locator('img')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mark read', exact: true })).toBeVisible();
  await expect(page.locator('#stats')).toContainText('Summary unavailable');
});

test('re-authenticates before approving a host review', async ({ page, request }) => {
  const moderator = enrollModerator('console-host-review');
  const applicant = await register(request, 'Console host review');
  const requested = await request.post(`${API}/users/me/host-review`, {
    headers: bearer(applicant),
    data: { note: '<b>host review note</b> & "quoted"' },
  });
  expect(requested.status(), 'queue a manual host review').toBe(202);
  const requestId = (await requested.json()).data.id as string;
  const rejectedApplicant = await register(request, 'Console host review reject');
  const rejectedRequest = await request.post(`${API}/users/me/host-review`, {
    headers: bearer(rejectedApplicant),
    data: { note: 'second host review' },
  });
  expect(rejectedRequest.status(), 'queue a second host review').toBe(202);
  const rejectedRequestId = (await rejectedRequest.json()).data.id as string;

  // Sign in for this test instead of reusing module state, so the case is
  // independently runnable with `-g`.
  const consoleToken = await moderatorSession(request, moderator);
  await useConsoleSession(page, consoleToken);
  await page.goto(CONSOLE_URL);
  await expect(page.locator('#app')).toBeVisible();
  await page.getByRole('button', { name: 'Host reviews', exact: true }).click();

  const row = page.locator('#list-body tr').filter({ hasText: applicant.user.name });
  await expect(row).toBeVisible();

  // A destructive/privilege-changing row action must ask first. Cancelling
  // leaves the queue untouched and sends no request.
  await row.getByRole('button', { name: 'Approve', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Are you sure you want to perform “Approve”?');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toBeVisible();
  const stillPending = await request.get(`${API}/moderation/host-reviews?status=ALL`, {
    headers: { authorization: `Bearer ${consoleToken}` },
  });
  expect(
    (await stillPending.json()).data.find((entry: { id: string }) => entry.id === requestId)
      .status,
    'cancelling the confirmation sends no decision'
  ).toBe('PENDING');

  // The first confirmed click must step up without acting. The queue-level
  // reauth form is visible on the host tab, so recover through the real UI and
  // retry.
  const refused = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes(`/moderation/host-reviews/${requestId}/approve`)
  );
  await row.getByRole('button', { name: 'Approve', exact: true }).click();
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click();
  expect((await refused).status()).toBe(403);
  await expect(page.locator('#reauth')).toBeVisible();
  await expect(page.locator('#reauth-status')).toContainText(
    'Password + authenticator code required'
  );
  await reauthenticateInConsole(page, moderator);

  const decision = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes(`/moderation/host-reviews/${requestId}/approve`)
  );
  await row.getByRole('button', { name: 'Approve', exact: true }).click();
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click();
  expect((await decision).status()).toBe(200);

  const queue = await request.get(`${API}/moderation/host-reviews?status=ALL`, {
    headers: { authorization: `Bearer ${consoleToken}` },
  });
  expect(queue.status()).toBe(200);
  const saved = (await queue.json()).data.find(
    (entry: { id: string }) => entry.id === requestId
  );
  expect(saved.status).toBe('APPROVED');
  expect(saved.user.canHostOverride).toBe(true);

  // The row-level Reject path must also work from the queue, after the same
  // session step-up, and must not grant the override.
  const rejectedRow = page
    .locator('#list-body tr')
    .filter({ hasText: rejectedApplicant.user.name });
  await expect(rejectedRow).toBeVisible();
  const rejected = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes(`/moderation/host-reviews/${rejectedRequestId}/reject`)
  );
  await rejectedRow.getByRole('button', { name: 'Reject', exact: true }).click();
  await dialog.getByRole('button', { name: 'Reject', exact: true }).click();
  expect((await rejected).status()).toBe(200);

  const rejectedQueue = await request.get(`${API}/moderation/host-reviews?status=ALL`, {
    headers: { authorization: `Bearer ${consoleToken}` },
  });
  const rejectedSaved = (await rejectedQueue.json()).data.find(
    (entry: { id: string }) => entry.id === rejectedRequestId
  );
  expect(rejectedSaved.status).toBe('REJECTED');
  expect(rejectedSaved.user.canHostOverride).toBe(false);
});

test('accepts an appeal through the visible re-authentication form, then signs out on a revoked session', async ({
  page,
  request,
}) => {
  // The suspension email is queued by the outbox worker (30-second ticks).
  test.setTimeout(75_000);
  const moderator = enrollModerator('console-appeal');
  const consoleToken = await moderatorSession(request, moderator);
  const victim = await register(request, 'Console appeal');
  await reauthenticate(request, consoleToken, moderator);
  const suspended = await request.post(`${API}/moderation/users/${victim.user.id}/suspend`, {
    headers: { authorization: `Bearer ${consoleToken}` },
    data: { days: 3, reason: 'Playwright appeal fixture' },
  });
  expect(suspended.status(), 'suspend the appeal fixture').toBe(200);

  const appealToken = await waitForAppealToken(victim.user.email);
  if (!appealToken) {
    const message =
      'the suspension email is only readable when the API runs with MAIL_TRANSPORT=file and MAIL_DIR';
    if (process.env.CI) throw new Error(message);
    test.skip(true, message);
  }

  // Reading the mail waits up to 30s, longer than the API's keep-alive
  // timeout. A POST on the shared context then reused a socket the server had
  // already closed and got ECONNRESET under load. A short-lived context opens
  // a fresh connection; the appeal route itself is unchanged.
  const appealRequest = await requestFactory.newContext();
  let submittedStatus = 0;
  let appealId = '';
  try {
    const submitted: APIResponse = await appealRequest.post(`${API}/appeals`, {
      headers: { accept: 'application/json' },
      data: { token: appealToken, message: `Please review this. ${HOSTILE_APPEAL}` },
    });
    submittedStatus = submitted.status();
    appealId = (await submitted.json()).data.id as string;
  } finally {
    await appealRequest.dispose();
  }
  expect(submittedStatus, 'submit the capability-link appeal').toBe(201);

  await useConsoleSession(page, consoleToken);
  await page.goto(CONSOLE_URL);
  await expect(page.locator('#app')).toBeVisible();
  await page.getByRole('button', { name: 'Appeals', exact: true }).click();

  const row = page.locator('#list-body tr').filter({ hasText: victim.user.name });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.locator('#detail-title')).toHaveText(`Appeal ${appealId}`);

  // The appeal message is rendered as text, never HTML.
  const meta = page.locator('#detail-meta');
  await expect(meta).toContainText(HOSTILE_APPEAL);
  await expect(meta.locator('svg')).toHaveCount(0);
  await expect(meta.locator('b')).toHaveCount(0);

  // The re-authentication controls are part of the visible detail panel here.
  await expect(page.locator('#reauth')).toBeVisible();
  await reauthenticateInConsole(page, moderator);

  const decision = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes(`/moderation/appeals/${appealId}/accept`)
  );
  await page.getByRole('button', { name: 'Accept and lift', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Accept and lift', exact: true }).click();
  expect((await decision).status()).toBe(200);

  const queue = await request.get(`${API}/moderation/appeals?status=ALL`, {
    headers: { authorization: `Bearer ${consoleToken}` },
  });
  expect(queue.status()).toBe(200);
  const saved = (await queue.json()).data.find(
    (entry: { id: string }) => entry.id === appealId
  );
  expect(saved.status).toBe('ACCEPTED');

  // Revoking the session server-side must return the console to sign-in on the
  // next call, without waiting for the JWT's own expiry.
  const logout = await request.post(`${API}/moderation/auth/logout`, {
    headers: { authorization: `Bearer ${consoleToken}` },
  });
  expect(logout.status()).toBe(200);
  await page.getByRole('button', { name: 'Sign-ins', exact: true }).click();
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  expect(
    (await page.context().cookies()).find((cookie) => cookie.name === MODERATOR_COOKIE_NAME)
  ).toBeUndefined();
  expect(
    await page.evaluate(() => sessionStorage.getItem('tillsamanas_moderator_token'))
  ).toBeNull();
});

test('signs out from the console header and revokes the session', async ({ page, request }) => {
  const moderator = enrollModerator('console-signout');
  const token = await moderatorSession(request, moderator);
  await useConsoleSession(page, token);
  await page.goto(CONSOLE_URL);
  await expect(page.locator('#app')).toBeVisible();

  const logout = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes('/moderation/auth/logout')
  );
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  expect((await logout).status()).toBe(200);
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('#signout')).toBeHidden();
  expect(
    (await page.context().cookies()).find((cookie) => cookie.name === MODERATOR_COOKIE_NAME)
  ).toBeUndefined();

  const oldToken = await request.get(`${API}/moderation/me`, {
    headers: { authorization: `Bearer ${token}` },
  });
  expect(oldToken.status(), 'the old session is revoked server-side').toBe(401);
});

test('shows an honest empty queue at phone and tablet widths', async ({ page, request }) => {
  const moderator = enrollModerator('console-empty');
  await page.route('**/api/v1/moderation/reports?**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [], nextCursor: null }),
    })
  );
  await signInToConsole(page, moderator);
  await expect(page.locator('#app')).toBeVisible();

  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 812 });
    await page.getByRole('button', { name: 'Newest', exact: true }).click();
    await expect(page.locator('#status')).toHaveText('No rows in this view.');
    await expect(page.locator('#list-body tr')).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      `empty queue has no horizontal overflow at ${width}px`
    ).toBeLessThanOrEqual(1);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      results.violations.map((violation) => violation.id),
      `empty queue has no axe violations at ${width}px`
    ).toEqual([]);
  }
});

const CONSOLE_STATE_COPY = {
  fa: {
    empty: 'در این نما ردیفی وجود ندارد.',
    offline:
      'اتصال قطع شده است. صف روی صفحه ممکن است قدیمی باشد. دوباره وصل شوید و تلاش کنید.',
    rate: 'درخواست‌های زیادی فرستاده شد. کمی صبر کنید و دوباره تلاش کنید.',
    retry: 'تلاش دوباره',
    title: 'کنسول مدیریت',
    unread: 'نخوانده',
  },
  sv: {
    empty: 'Det finns inga rader i den här vyn.',
    offline:
      'Du är offline. Kön på skärmen kan vara inaktuell. Anslut igen och försök på nytt.',
    rate: 'För många förfrågningar. Vänta en stund och försök igen.',
    retry: 'Försök igen',
    title: 'Moderationskonsol',
    unread: 'Olästa',
  },
  en: {
    empty: 'No rows in this view.',
    offline:
      'You are offline. The queue on screen may be out of date. Reconnect, then try again.',
    rate: 'Too many requests. Wait a moment, then try again.',
    retry: 'Try again',
    title: 'Moderation console',
    unread: 'Unread',
  },
} as const;

test('localizes empty, offline and 429 copy at 375 and 768 in fa/sv/en', async ({
  page,
  context,
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  const moderator = enrollModerator('console-locale');
  const reporter = await register(request, 'Locale reporter');
  const target = await register(request, 'Locale target');
  const created = await request.post(`${API}/reports`, {
    headers: bearer(reporter),
    data: {
      targetType: 'PROFILE',
      targetId: target.user.id,
      reason: 'SAFETY_RISK',
      details: 'Localized reason fixture',
    },
  });
  expect(created.status(), 'seed a safety-risk report').toBe(201);
  const reportId = (await created.json()).data.id as string;
  await signInToConsole(page, moderator);

  for (const lang of ['fa', 'sv', 'en'] as const) {
    const copy = CONSOLE_STATE_COPY[lang];
    for (const width of [375, 768] as const) {
      await page.setViewportSize({ width, height: 812 });
      await page.route('**/api/v1/moderation/reports?**', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [], nextCursor: null }),
        })
      );
      await page.goto(`${CONSOLE_URL}?lang=${lang}`);
      await expect(page.locator('#app')).toBeVisible();
      await expect(page.locator('#status')).toHaveText(copy.empty);
      await expect(page.locator('h1')).toHaveText(copy.title);
      await expect(page.locator(`[data-tab="unread"]`)).toHaveText(copy.unread);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('html')).toHaveAttribute(
        'dir',
        lang === 'fa' ? 'rtl' : 'ltr'
      );

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(
        results.violations.map((violation) => violation.id),
        `${lang} empty console has no axe violations at ${width}px`
      ).toEqual([]);

      const banner = page.locator('#connection');
      const retry = page.getByRole('button', { name: copy.retry, exact: true });
      await context.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event('offline')));
      await expect(banner).toBeVisible();
      await expect(banner).toContainText(copy.offline);
      await expect(banner).toHaveAttribute('lang', lang);
      await expect(banner).toHaveAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        `${lang} offline banner has no overflow at ${width}px`
      ).toBeLessThanOrEqual(1);

      await context.setOffline(false);
      await retry.click();
      await expect(banner).toBeHidden();

      await page.unroute('**/api/v1/moderation/reports?**');
      await page.route('**/api/v1/moderation/reports?**', (route) =>
        route.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Too many requests' }),
        })
      );
      await page.getByRole('button', { name: copy.unread, exact: true }).click();
      await expect(banner).toBeVisible();
      await expect(banner).toContainText(copy.rate);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        `${lang} 429 banner has no overflow at ${width}px`
      ).toBeLessThanOrEqual(1);

      await page.unroute('**/api/v1/moderation/reports?**');
      await retry.click();
      await expect(banner).toBeHidden();
    }
  }
  await context.setOffline(false);

  // Dynamic enum labels preserve underscores; this failed before the shared
  // enumKey helper and would show SAFETY_RISK to a Swedish moderator.
  await page.goto(`${CONSOLE_URL}?lang=sv&report=${reportId}`);
  await expect(page.locator('#detail-title')).toContainText(reportId);
  await expect(page.locator('#detail-meta')).toContainText('Säkerhetsrisk');

  // The visible switch preserves the current queue/report query, and the Lax
  // preference cookie keeps it when the moderator arrives from another site.
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${CONSOLE_URL}?lang=en&queue=unread`);
  await page.getByRole('link', { name: 'Svenska', exact: true }).click();
  await expect(page).toHaveURL(/lang=sv/);
  await expect(page).toHaveURL(/queue=unread/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
  await expect(page.locator('[data-tab="unread"]')).toHaveText(CONSOLE_STATE_COPY.sv.unread);
  await page.goto('http://localhost:3344/');
  await page.evaluate((url) => {
    const link = document.createElement('a');
    link.href = url;
    link.textContent = 'Open console';
    document.body.appendChild(link);
  }, CONSOLE_URL);
  await page.getByRole('link', { name: 'Open console' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
  await expect(page.locator('h1')).toHaveText(CONSOLE_STATE_COPY.sv.title);
  await expect(page.locator('#connection-retry')).toHaveText(CONSOLE_STATE_COPY.sv.retry);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ).toBeLessThanOrEqual(1);

  // The browser header path must work without ?lang: Swedish is preferred over
  // an unacceptable English range and must set the shell and retry label.
  // Playwright owns Accept-Language through the context locale; a plain extra
  // header is ignored for a top-level navigation.
  const headerContext = await browser.newContext({ locale: 'sv-SE' });
  const headerPage = await headerContext.newPage();
  try {
    await headerPage.goto(CONSOLE_URL);
    await expect(headerPage.locator('html')).toHaveAttribute('lang', 'sv');
    await expect(headerPage.locator('#connection-retry')).toHaveText(CONSOLE_STATE_COPY.sv.retry);
  } finally {
    await headerContext.close();
  }
});

test('renders the queue and detail without overflow at 375, 768, 1280 and 1440', async ({
  page,
  request,
}) => {
  const moderator = enrollModerator('console-responsive');
  const reporter = await register(request, 'Responsive reporter');
  const target = await register(request, 'Responsive target');
  const report = await request.post(`${API}/reports`, {
    headers: bearer(reporter),
    data: {
      targetType: 'PROFILE',
      targetId: target.user.id,
      reason: 'HARASSMENT',
      details: `Responsive queue fixture ${Date.now()} ${'long-unbroken-content-'.repeat(40)}`,
    },
  });
  expect(report.status(), 'seed one pending report').toBe(201);
  const reportId = (await report.json()).data.id as string;

  await page.setViewportSize({ width: 375, height: 812 });
  await signInToConsole(page, moderator);
  await expect(page.locator('#app')).toBeVisible();

  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 812 });

    // The list is a card layout here; the document itself must never scroll
    // sideways, even when a reported target is long.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      `no horizontal page overflow at ${width}px`
    ).toBeLessThanOrEqual(1);

    // The queue shows the target id, not the report id; the detail heading
    // carries the report id.
    const row = page.locator('#list-body tr').filter({ hasText: target.user.id });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.locator('#detail-title')).toHaveText(`Report ${reportId}`);
    await expect(page.locator('#detail-meta')).toContainText('Harassment');
    await expect(page.locator('#detail-meta')).toContainText('long-unbroken-content-');

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      `no horizontal page overflow with detail at ${width}px`
    ).toBeLessThanOrEqual(1);

    // 44 px is the touch target rule; the console applies it in its <=768 px
    // card layout. The 1440 px desktop table is audited for overflow and axe.
    if (width <= 768) {
      const targets = await page.evaluate(() =>
        Array.from(document.querySelectorAll('button, input:not([type="checkbox"])'))
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          })
          .map((element) => ({
            label: element.textContent?.trim() || element.getAttribute('placeholder') || element.id,
            height: element.getBoundingClientRect().height,
          }))
      );
      for (const target of targets) {
        expect(target.height, `${target.label} is at least 44px at ${width}px`).toBeGreaterThanOrEqual(43.5);
      }
      expect(
        await page.locator('.check').first().evaluate((element) => element.getBoundingClientRect().height),
        `the checkbox row is at least 44px at ${width}px`
      ).toBeGreaterThanOrEqual(43.5);
    }

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      results.violations.map((violation) => ({
        rule: violation.id,
        impact: violation.impact,
        targets: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
      })),
      `no axe violations at ${width}px`
    ).toEqual([]);

    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.locator('#detail')).toBeHidden();
  }
});

test('announces a dropped connection and a rate limit in the queue, then recovers', async ({
  page,
  context,
  request,
}) => {
  // Two viewports each exercise offline, 429 and a dropped request; a loaded
  // four-worker run can need more than the default 30 seconds.
  test.setTimeout(60_000);
  const moderator = enrollModerator('console-connection');
  await signInToConsole(page, moderator);
  await expect(page.locator('#stats')).toContainText('Pending');
  const banner = page.locator('#connection');
  const retry = page.getByRole('button', { name: 'Try again', exact: true });

  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 812 });

    await context.setOffline(true);
    // The offline event is the real input the console listens for; emit it too
    // because the emulated network switch does not always dispatch it.
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('You are offline');
    expect(
      await retry.evaluate((element) => element.getBoundingClientRect().height),
      `offline retry is at least 44px at ${width}px`
    ).toBeGreaterThanOrEqual(44);

    await context.setOffline(false);
    await retry.click();
    await expect(banner).toBeHidden();
    await expect(page.locator('#app')).toBeVisible();

    await page.route('**/api/v1/moderation/reports?**', (route) =>
      route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Too many requests' }),
      })
    );
    await page.getByRole('button', { name: 'Unread', exact: true }).click();
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Too many requests');
    await expect(banner).toContainText('Wait a moment');

    await page.unroute('**/api/v1/moderation/reports?**');
    await retry.click();
    await expect(banner).toBeHidden();
    await expect(page.locator('#list-head')).toContainText('When');

    // A request that never reaches the server must not claim HTTP 0.
    await page.route('**/api/v1/moderation/reports?**', (route) => route.abort());
    await page.getByRole('button', { name: 'Unread', exact: true }).click();
    await expect(banner).toContainText('You are offline');
    await expect(page.locator('#status')).toContainText('You are offline');
    await expect(page.locator('#status')).not.toContainText('HTTP 0');
    await page.unroute('**/api/v1/moderation/reports?**');
    await retry.click();
    await expect(banner).toBeHidden();
  }
});
