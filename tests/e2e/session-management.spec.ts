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
