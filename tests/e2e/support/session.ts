import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { API, PASSWORD } from './accounts';
import { waitForLoginHydration } from './hydration';

/** Sign in through the real form and return the access token for claim checks. */
export async function signIn(
  page: Page,
  email: string,
  password = PASSWORD
): Promise<{ token: string; name: string }> {
  await page.goto('/en/auth/login');
  await waitForLoginHydration(page);
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  const response = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === 'POST' &&
      new URL(candidate.url()).pathname === '/api/v1/auth/login'
  );
  await page
    .locator('#main-content')
    .getByRole('button', { name: 'Sign In', exact: true })
    .click();
  const login = await response;
  expect(login.status()).toBe(200);
  const body = await login.json();
  expect(body.data.refreshToken, 'cookie login leaked the refresh token to JavaScript').toBeUndefined();
  expect(typeof body.data.token, 'login returned an access token').toBe('string');
  await expect(page).toHaveURL(/\/en\/events/, { timeout: 20_000 });
  await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
    timeout: 20_000,
  });
  return { token: body.data.token as string, name: body.data.user.name as string };
}

/** Delete a throwaway member with a fresh login, even when its old token expired. */
export async function deleteMember(
  request: APIRequestContext,
  email: string,
  password = PASSWORD
): Promise<void> {
  const login = await request.post(`${API}/auth/login`, { data: { email, password } });
  if (!login.ok()) return;
  const token = (await login.json()).data.token as string;
  await request
    .delete(`${API}/users/me`, {
      headers: { authorization: `Bearer ${token}` },
      data: { password, lang: 'en' },
    })
    .catch(() => undefined);
}
