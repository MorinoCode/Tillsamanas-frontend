import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { API, PASSWORD, bearer, register } from './support/accounts';
import { COOKIE_URL, WEB_ORIGIN } from './support/cookie-matrix';
import { waitForHydration } from './support/hydration';
import { emailChangeLinks, resetLink } from './support/mailbox';
import { deleteMember, signIn } from './support/session';
import { expectNoAuthStorage } from './support/storage';

/**
 * Cookie transport must survive the real session lifecycle, not only sign-in
 * and logout. These journeys run against AUTH_REFRESH_COOKIE=1 in the
 * pixel-chromium and iphone-webkit projects. Every account is a reserved
 * @example.test fixture and every wait is a response or a poll.
 */
const NEW_PASSWORD = 'Cookie-lifecycle9!';

async function expectSignedOut(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Sign In', exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('button', { name: /Account menu/ })).toHaveCount(0);
}

async function expectNoRefreshCookie(context: BrowserContext): Promise<void> {
  await expect
    .poll(
      async () => {
        const cookies = await context.cookies(COOKIE_URL);
        return cookies.some((cookie) => cookie.name === 'tills_refresh');
      },
      { timeout: 15_000, intervals: [100, 250, 500] }
    )
    .toBe(false);
}

test('logout-all ends every cookie session and both tabs', async ({ page, context, request }) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Cookie logout all', { city: 'Stockholm' });
  const second = await context.newPage();
  try {
    await signIn(page, member.user.email);
    await second.goto('/en/events');
    await expect(second.getByRole('button', { name: /Account menu/ })).toBeVisible({
      timeout: 20_000,
    });
    await expectNoAuthStorage(page);
    await expectNoAuthStorage(second);

    const revoked = await request.post(`${API}/auth/logout-all`, {
      headers: bearer(member),
    });
    expect(revoked.status(), 'logout-all revokes every session').toBe(200);

    await page.reload();
    await second.reload();
    await expectSignedOut(page);
    await expectSignedOut(second);
    await expectNoRefreshCookie(context);
    await expectNoAuthStorage(page);
    await expectNoAuthStorage(second);
  } finally {
    await second.close();
    await deleteMember(request, member.user.email, PASSWORD);
  }
});

test('removing the refresh cookie signs the browser out on reload', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Cookie removal', { city: 'Stockholm' });
  try {
    await signIn(page, member.user.email);
    await context.clearCookies();
    await page.reload();
    await expectSignedOut(page);
    await expectNoRefreshCookie(context);
    await expectNoAuthStorage(page);
  } finally {
    await deleteMember(request, member.user.email, PASSWORD);
  }
});

test('a password reset revokes the cookie session before the new sign-in', async ({
  page,
  context,
  request,
  browser,
}) => {
  test.setTimeout(120_000);
  const started = Date.now();
  const member = await register(request, 'Cookie reset', { city: 'Stockholm' });
  try {
    await signIn(page, member.user.email);

    await page.goto('/en/auth/forgot');
    await waitForHydration(page, '#forgot-email');
    await page.getByLabel('Email Address').fill(member.user.email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText(/a reset link is on its way/)).toBeVisible();

    const link = await resetLink(member.user.email, started);
    expect(link, 'the reset email contains its link').toBeTruthy();
    const { search } = new URL(link!, WEB_ORIGIN);
    await page.goto(`/en/auth/reset${search}`);
    await waitForHydration(page, '#reset-password');
    await page.getByLabel('New password').fill(NEW_PASSWORD);
    await page.getByLabel('Confirm password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.getByText(/Password saved/)).toBeVisible();

    await page.goto('/en/events');
    await expectSignedOut(page);
    await expectNoRefreshCookie(context);
    await expectNoAuthStorage(page);

    // WebKit autofills the old saved password after the reset. A fresh context
    // proves the new credential through the same real form without that cache.
    const freshContext = await browser.newContext({
      ignoreHTTPSErrors: true,
      baseURL: WEB_ORIGIN,
    });
    try {
      const freshPage = await freshContext.newPage();
      await signIn(freshPage, member.user.email, NEW_PASSWORD);
      await expectNoAuthStorage(freshPage);
    } finally {
      await freshContext.close();
    }
  } finally {
    await deleteMember(request, member.user.email, NEW_PASSWORD);
  }
});

test('changing the email signs out the cookie session and keeps the new address', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(120_000);
  const started = Date.now();
  const member = await register(request, 'Cookie email change', { city: 'Stockholm' });
  const newEmail = `pw.cookie-changed.${Date.now()}${Math.random().toString(36).slice(2, 7)}@example.test`;
  try {
    await signIn(page, member.user.email);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    await page.getByRole('button', { name: 'Change email' }).click();
    const dialog = page.getByRole('dialog', { name: 'Change email address' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('New email address').fill(newEmail);
    await dialog.getByLabel('Current password').fill(PASSWORD);
    await dialog.getByRole('button', { name: 'Send confirmation links' }).click();
    await expect(dialog.getByRole('status')).toContainText('Check both inboxes');

    const [oldLink, newLink] = await emailChangeLinks(member.user.email, newEmail, started);
    expect(oldLink, 'the old address receives a link').toBeTruthy();
    expect(newLink, 'the new address receives a link').toBeTruthy();
    const pathFor = (link: string) => {
      const parsed = new URL(link, WEB_ORIGIN);
      return `/en/auth/email-change${parsed.search}`;
    };
    await page.goto(pathFor(oldLink!));
    await expect(page.getByText(/One side is confirmed/)).toBeVisible({ timeout: 10_000 });
    await page.goto(pathFor(newLink!));
    await expect(
      page.getByText(/The account email changed and every session was signed out/)
    ).toBeVisible({ timeout: 10_000 });

    // The confirmation route keeps the old header until the next boot; reloading
    // Events proves the browser session itself, not only the message, is gone.
    await page.goto('/en/events');
    await expectSignedOut(page);
    await expectNoRefreshCookie(context);
    await expectNoAuthStorage(page);

    const login = await request.post(`${API}/auth/login`, {
      data: { email: newEmail, password: PASSWORD },
    });
    expect(login.status(), 'the new address signs in').toBe(200);
  } finally {
    await deleteMember(request, newEmail, PASSWORD);
    await deleteMember(request, member.user.email, PASSWORD);
  }
});

test('deleting the account clears the cookie and web storage', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Cookie delete', { city: 'Stockholm' });
  try {
    await signIn(page, member.user.email);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Delete my account', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete the account?' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Password', { exact: true }).fill(PASSWORD);
    const deleted = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        new URL(response.url()).pathname === '/api/v1/users/me'
    );
    await dialog.getByRole('button', { name: 'Delete permanently' }).click();
    expect((await deleted).status(), 'the account is deleted').toBe(200);
    await expectSignedOut(page);
    await expectNoRefreshCookie(context);
    await expectNoAuthStorage(page);
  } finally {
    // A successful deletion leaves no account; a failed one still needs cleanup.
    await deleteMember(request, member.user.email, PASSWORD);
  }
});
