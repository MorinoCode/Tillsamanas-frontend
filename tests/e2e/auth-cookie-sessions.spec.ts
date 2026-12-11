import { expect, test, type BrowserContext } from '@playwright/test';
import { API, PASSWORD, bearer, register } from './support/accounts';
import { COOKIE_URL } from './support/cookie-matrix';
import { deleteMember, signIn } from './support/session';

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

test('cookie mode revokes another device, then clears the current cookie in both tabs', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Cookie session UI', { city: 'Stockholm' });
  const second = await context.newPage();
  const otherLogin = await request.post(`${API}/auth/login`, {
    headers: { 'user-agent': 'Cookie session iPhone' },
    data: { email: member.user.email, password: PASSWORD },
  });
  expect(otherLogin.status()).toBe(200);
  const otherToken = ((await otherLogin.json()).data as { token: string }).token;

  try {
    const listed = await request.get(`${API}/users/me/sessions`, {
      headers: bearer(member),
    });
    expect(listed.status()).toBe(200);
    const registeredSession = ((await listed.json()).data as { id: string; current: boolean }[]).find(
      (session) => session.current
    );
    expect(registeredSession).toBeTruthy();
    const registered = await request.delete(
      `${API}/users/me/sessions/${registeredSession!.id}`,
      { headers: bearer(member) }
    );
    expect(registered.status()).toBe(200);
    const { token } = await signIn(page, member.user.email);
    await page.goto('/en/profile');
    await second.goto('/en/profile');

    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Tillsamanas settings' });
    await dialog.getByRole('button', { name: 'Manage sessions' }).click();
    await expect(dialog.getByRole('listitem')).toHaveCount(2);
    const other = dialog
      .getByRole('listitem')
      .filter({ hasText: 'iPhone' })
      .filter({ hasNotText: 'This device' });
    await expect(other).toHaveCount(1);

    const revokedOther = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        /\/api\/v1\/users\/me\/sessions\/[^/]+$/.test(new URL(response.url()).pathname)
    );
    await other.getByRole('button', { name: 'Sign out: iPhone' }).click();
    expect((await revokedOther).status()).toBe(200);
    await expect(dialog.getByRole('listitem')).toHaveCount(1);
    expect((await context.cookies(COOKIE_URL)).some((cookie) => cookie.name === 'tills_refresh')).toBe(
      true
    );
    const otherStale = await request.get(`${API}/users/me`, {
      headers: { authorization: `Bearer ${otherToken}` },
    });
    expect(otherStale.status()).toBe(401);

    const currentRow = dialog.getByRole('listitem').filter({ hasText: 'This device' });
    const revokedCurrent = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        /\/api\/v1\/users\/me\/sessions\/[^/]+$/.test(new URL(response.url()).pathname)
    );
    await currentRow.getByRole('button').click();
    expect((await revokedCurrent).status()).toBe(200);

    await expectNoRefreshCookie(context);
    await expect(page).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });
    await expect(second).toHaveURL(/\/en\/auth\/login/, { timeout: 20_000 });
    expect(await page.evaluate(() => localStorage.getItem('tills_token'))).toBeNull();
    expect(await second.evaluate(() => localStorage.getItem('tills_token'))).toBeNull();
    const stale = await request.get(`${API}/users/me`, { headers: bearer({ ...member, token }) });
    expect(stale.status()).toBe(401);
  } finally {
    await deleteMember(request, member.user.email);
  }
});
