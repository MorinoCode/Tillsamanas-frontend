import { expect, test, type APIRequestContext } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession, type Account } from './support/accounts';
import { deleteMember } from './support/session';

async function loginAsDevice(
  request: APIRequestContext,
  member: Account,
  userAgent: string
): Promise<string> {
  const response = await request.post(`${API}/auth/login`, {
    headers: { 'user-agent': userAgent },
    data: { email: member.user.email, password: PASSWORD },
  });
  expect(response.status(), `sign in as ${userAgent}`).toBe(200);
  return ((await response.json()).data as { token: string }).token;
}

test('a member revokes one device and then every other device from settings', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Session manager', { city: 'Stockholm' });
  const windowsToken = await loginAsDevice(request, member, 'Session proof Windows');
  const iphoneToken = await loginAsDevice(request, member, 'Session proof iPhone');

  try {
    await useSession(page, member);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Tillsamanas settings' });

    const listed = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/users/me/sessions'
    );
    await dialog.getByRole('button', { name: 'Manage sessions' }).click();
    expect((await listed).status(), 'the API lists the sessions').toBe(200);

    await expect(dialog.getByRole('listitem')).toHaveCount(3);
    await expect(dialog.getByText('This device', { exact: true })).toHaveCount(1);
    // The test browser itself is a Windows device; the API-created Windows
    // session is the one that is not marked as this device.
    await expect(dialog.getByText('Windows')).toHaveCount(2);
    await expect(dialog.getByText('iPhone', { exact: true })).toHaveCount(1);
    const windowsOther = dialog
      .getByRole('listitem')
      .filter({ hasText: 'Windows' })
      .filter({ hasNotText: 'This device' });
    await expect(windowsOther).toHaveCount(1);

    const revoked = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        /\/api\/v1\/users\/me\/sessions\/[^/]+$/.test(new URL(response.url()).pathname)
    );
    await windowsOther.getByRole('button', { name: 'Sign out: Windows' }).click();
    expect((await revoked).status(), 'the selected session is revoked').toBe(200);
    await expect(dialog.getByText('That session was signed out.')).toBeVisible();
    await expect(dialog.getByRole('listitem')).toHaveCount(2);

    const stale = await request.get(`${API}/users/me`, {
      headers: { authorization: `Bearer ${windowsToken}` },
    });
    expect(stale.status(), 'the revoked device loses access immediately').toBe(401);
    const stillActive = await request.get(`${API}/users/me`, {
      headers: { authorization: `Bearer ${iphoneToken}` },
    });
    expect(stillActive.status(), 'the untouched device keeps access').toBe(200);

    const revokedOthers = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/users/me/sessions/revoke-others'
    );
    await dialog.getByRole('button', { name: 'Sign out all other devices' }).click();
    expect((await revokedOthers).status(), 'all other sessions are revoked').toBe(200);
    await expect(dialog.getByText('All other sessions were signed out.')).toBeVisible();
    await expect(dialog.getByRole('listitem')).toHaveCount(1);
    await expect(dialog.getByText('No other device is signed in.')).toBeVisible();

    const otherStale = await request.get(`${API}/users/me`, {
      headers: { authorization: `Bearer ${iphoneToken}` },
    });
    expect(otherStale.status(), 'the last other device loses access').toBe(401);
    const current = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect(current.status(), 'the current device stays signed in').toBe(200);
  } finally {
    await deleteMember(request, member.user.email);
  }
});

test('signing out all devices revokes a second browser session and survives reload', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Sign out everywhere', { city: 'Stockholm' });
  const secondContext = await browser.newContext();
  const secondPage = await secondContext.newPage();

  try {
    // A distinct real browser context with its own session row, seeded with a
    // real API login for that account.
    const secondLogin = await request.post(`${API}/auth/login`, {
      data: { email: member.user.email, password: PASSWORD },
    });
    expect(secondLogin.status(), 'sign in the second browser').toBe(200);
    const second = (await secondLogin.json()).data as {
      token: string;
      refreshToken: string;
    };
    await useSession(secondPage, { ...member, ...second });
    await secondPage.goto('/en/profile');
    await expect(secondPage.getByRole('heading', { name: 'Profile' })).toBeVisible();
    await useSession(page, member);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Tillsamanas settings' });
    await settings.getByRole('button', { name: 'Manage sessions' }).click();
    await expect(settings.getByRole('listitem')).toHaveCount(2);

    await page.route('**/api/v1/auth/logout-all', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Temporary failure' }),
      });
    });

    const trigger = settings.getByRole('button', { name: 'Sign out all devices' });
    await trigger.click();
    const confirm = page.getByRole('dialog', { name: 'Sign out all devices?' });
    await expect(confirm).toHaveAccessibleDescription(
      'This device and every other device will be signed out. You must sign in again to continue.'
    );
    await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();

    const failed = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/logout-all'
    );
    await confirm.getByRole('button', { name: 'Sign out everywhere' }).click();
    expect((await failed).status(), 'the failed request is surfaced').toBe(500);
    await expect(confirm.getByRole('alert')).toContainText(
      'Could not sign out all devices. Check your connection and try again.'
    );
    await expect(confirm).toBeVisible();
    await expect(page).toHaveURL(/\/en\/profile$/);
    const stillSignedIn = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect(stillSignedIn.status(), 'a failed sign-out keeps the session').toBe(200);

    await page.unroute('**/api/v1/auth/logout-all');
    const revoked = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/logout-all'
    );
    await confirm.getByRole('button', { name: 'Sign out everywhere' }).click();
    const revokedResponse = await revoked;
    expect(revokedResponse.status(), 'all sessions are revoked').toBe(200);
    expect((await revokedResponse.json()).data).toMatchObject({ revoked: 2, current: true });

    await expect(page).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });
    await expect(
      page.getByRole('status').getByText('All devices were signed out.', { exact: true })
    ).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('tills_token'))).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem('tills_refresh'))).toBeNull();

    // A reload runs the stale-refresh path with the revocation already durable.
    await page.reload();
    await expect(page).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });
    await secondPage.reload();
    await expect(secondPage).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });

    const firstStale = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect(firstStale.status(), 'the first access token is rejected').toBe(401);
    const secondStale = await request.get(`${API}/users/me`, {
      headers: { authorization: `Bearer ${second.token}` },
    });
    expect(secondStale.status(), 'the second browser access token is rejected').toBe(401);
  } finally {
    await secondContext.close();
    await deleteMember(request, member.user.email);
  }
});

const SIGN_OUT_ALL_COPY = {
  en: {
    settings: 'Tillsamanas settings',
    manage: 'Manage sessions',
    trigger: 'Sign out all devices',
    title: 'Sign out all devices?',
    body: 'This device and every other device will be signed out. You must sign in again to continue.',
    cancel: 'Cancel',
    confirm: 'Sign out everywhere',
  },
  fa: {
    settings: 'تنظیمات تیل‌ساماناس',
    manage: 'مدیریت نشست‌ها',
    trigger: 'خروج از همهٔ دستگاه‌ها',
    title: 'از همهٔ دستگاه‌ها خارج شوی؟',
    body:
      'همین دستگاه و همهٔ دستگاه‌های دیگر از حساب خارج می‌شوند. برای ادامه باید دوباره وارد شوی.',
    cancel: 'انصراف',
    confirm: 'خروج از همه',
  },
  sv: {
    settings: 'Inställningar',
    manage: 'Hantera sessioner',
    trigger: 'Logga ut från alla enheter',
    title: 'Logga ut från alla enheter?',
    body:
      'Den här enheten och alla andra enheter loggas ut. Du måste logga in igen för att fortsätta.',
    cancel: 'Avbryt',
    confirm: 'Logga ut överallt',
  },
} as const;

test('the sign-out-all dialog fits every locale at 375, 768, 1280 and 1440', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const member = await register(request, 'Sign out all layout', { city: 'Stockholm' });

  try {
    await useSession(page, member);
    for (const lang of ['en', 'fa', 'sv'] as const) {
      const copy = SIGN_OUT_ALL_COPY[lang];
      await page.goto(`/${lang}/profile`);
      await page.getByRole('button', { name: copy.settings, exact: true }).click();
      await page.getByRole('button', { name: copy.manage, exact: true }).click();
      const trigger = page.getByRole('button', { name: copy.trigger, exact: true });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();

      const dialog = page.getByRole('dialog', { name: copy.title });
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleDescription(copy.body);
      await expect(dialog.getByRole('button', { name: copy.cancel })).toBeFocused();

      for (const width of [375, 768, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(dialog).toBeVisible();
        await dialog.getByText(copy.body).scrollIntoViewIfNeeded();

        const box = await dialog.boundingBox();
        expect(box, `the ${lang} dialog has a box at ${width}`).not.toBeNull();
        expect(box!.x, `the ${lang} dialog starts inside ${width}`).toBeGreaterThanOrEqual(0);
        expect(
          box!.x + box!.width,
          `the ${lang} dialog ends inside ${width}`
        ).toBeLessThanOrEqual(width + 0.5);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth
          ),
          `no horizontal page overflow at ${lang} ${width}`
        ).toBeLessThanOrEqual(0);

        for (const name of [copy.cancel, copy.confirm]) {
          const button = dialog.getByRole('button', { name, exact: true });
          await button.scrollIntoViewIfNeeded();
          const buttonBox = await button.boundingBox();
          expect(buttonBox, `the ${lang} ${name} button has a box at ${width}`).not.toBeNull();
          expect(
            buttonBox!.height,
            `the ${lang} ${name} button is a touch target at ${width}`
          ).toBeGreaterThanOrEqual(44);
        }
      }

      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
    }
  } finally {
    await deleteMember(request, member.user.email);
  }
});

test('a stale current session never claims that every device signed out', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Stale sign out all', { city: 'Stockholm' });
  const secondLogin = await request.post(`${API}/auth/login`, {
    data: { email: member.user.email, password: PASSWORD },
  });
  expect(secondLogin.status(), 'sign in a second live session').toBe(200);
  const secondToken = (await secondLogin.json()).data.token as string;

  try {
    await useSession(page, member);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Tillsamanas settings' });
    await settings.getByRole('button', { name: 'Manage sessions' }).click();
    await expect(settings.getByRole('listitem')).toHaveCount(2);

    // Revoke only this session behind the UI's back. Its access and refresh are
    // both dead while the second live session remains valid.
    const listed = await request.get(`${API}/users/me/sessions`, { headers: bearer(member) });
    expect(listed.status()).toBe(200);
    const current = (await listed.json()).data.find((row: { current: boolean }) => row.current);
    expect(current, 'the browser session is listed as current').toBeTruthy();
    const revoked = await request.delete(`${API}/users/me/sessions/${current.id}`, {
      headers: bearer(member),
    });
    expect(revoked.status(), 'revoke the current session only').toBe(200);

    await settings.getByRole('button', { name: 'Sign out all devices' }).click();
    const confirm = page.getByRole('dialog', { name: 'Sign out all devices?' });
    await confirm.getByRole('button', { name: 'Sign out everywhere' }).click();

    await expect(page).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });
    await expect(
      page.getByRole('status').getByText(
        'Your session already ended. Sign in again to finish signing out your other devices.',
        { exact: true }
      )
    ).toBeVisible();
    await expect(page.getByText('All devices were signed out.')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('tills_token'))).toBeNull();

    const secondStillLive = await request.get(`${API}/users/me`, {
      headers: { authorization: `Bearer ${secondToken}` },
    });
    expect(secondStillLive.status(), 'the untouched session stays valid').toBe(200);

    await page.reload();
    await expect(page).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });
  } finally {
    await deleteMember(request, member.user.email);
  }
});

test('signing out this device ends the session in both open tabs', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Session tabs', { city: 'Stockholm' });
  const second = await context.newPage();

  try {
    await useSession(page, member);
    await useSession(second, member);
    await page.goto('/en/profile');
    await second.goto('/en/profile');

    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Tillsamanas settings' });
    await dialog.getByRole('button', { name: 'Manage sessions' }).click();
    const currentRow = dialog.getByRole('listitem').filter({ hasText: 'This device' });
    await expect(currentRow).toHaveCount(1);

    const revoked = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        /\/api\/v1\/users\/me\/sessions\/[^/]+$/.test(new URL(response.url()).pathname)
    );
    await currentRow.getByRole('button').click();
    expect((await revoked).status(), 'the current session is revoked').toBe(200);

    await expect(page).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });
    await expect(second).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });
    expect(await page.evaluate(() => localStorage.getItem('tills_token'))).toBeNull();
    expect(await second.evaluate(() => localStorage.getItem('tills_token'))).toBeNull();

    const stale = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect(stale.status(), 'the revoked access token is rejected').toBe(401);
  } finally {
    await deleteMember(request, member.user.email);
  }
});
