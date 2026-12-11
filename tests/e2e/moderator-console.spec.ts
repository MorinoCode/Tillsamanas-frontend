import { expect, test } from '@playwright/test';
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

  // The first click must step up without acting. The queue-level reauth form
  // is visible on the host tab, so recover through the real UI and retry.
  const refused = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes(`/moderation/host-reviews/${requestId}/approve`)
  );
  await row.getByRole('button', { name: 'Approve', exact: true }).click();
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

  const submitted = await request.post(`${API}/appeals`, {
    headers: { accept: 'application/json' },
    data: { token: appealToken, message: `Please review this. ${HOSTILE_APPEAL}` },
  });
  expect(submitted.status(), 'submit the capability-link appeal').toBe(201);
  const appealId = (await submitted.json()).data.id as string;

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
