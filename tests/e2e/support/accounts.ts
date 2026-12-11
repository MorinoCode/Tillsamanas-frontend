import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { API_BASE } from './cookie-matrix';

// Always use the origin the browser uses: HTTP by default, the HTTPS proxy in
// TLS mode. The cookie-matrix mode owns that decision.
export const API = API_BASE;
export const PASSWORD = 'Playwright-pass1!';

export interface Account {
  user: { id: string; name: string; email: string };
  token: string;
  refreshToken: string;
}

/** Every account uses the reserved @example.test domain so teardown owns it. */
export async function register(
  request: APIRequestContext,
  label: string,
  options: { city?: string; lang?: 'fa' | 'en' | 'sv' } = {}
): Promise<Account> {
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const name = `PW ${label} ${stamp}`;
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const email = `pw.${slug}.${stamp}@example.test`;
  const response = await request.post(`${API}/auth/register`, {
    data: {
      email,
      password: PASSWORD,
      name,
      age: 30,
      ...(options.city ? { city: options.city } : {}),
      lang: options.lang ?? 'en',
      acceptGuidelines: true,
    },
  });
  expect(response.status(), 'register a throwaway member').toBe(201);
  const payload = (await response.json()).data as Account;
  return { ...payload, user: { ...payload.user, email } };
}

export function bearer(account: Account): { authorization: string } {
  return { authorization: `Bearer ${account.token}` };
}

/**
 * Delete throwaway members in reverse creation order. The caller owns the
 * array, so a setup failure after the first registration still cleans it.
 */
export async function deleteAccounts(
  request: APIRequestContext,
  accounts: Account[]
): Promise<void> {
  for (const account of [...accounts].reverse()) {
    const removed = await request.delete(`${API}/users/me`, {
      headers: bearer(account),
      data: { password: PASSWORD, lang: 'en' },
    });
    expect(removed.ok(), `delete ${account.user.email}`).toBe(true);
  }
}

/** The web app reads these two keys on boot; it has no cookie session yet. */
export async function useSession(page: Page, account: Account): Promise<void> {
  await page.addInitScript(
    ([token, refreshToken]) => {
      window.localStorage.setItem('tills_token', token);
      window.localStorage.setItem('tills_refresh', refreshToken);
    },
    [account.token, account.refreshToken]
  );
}
