import {
  expect,
  request as requestFactory,
  type APIRequestContext,
  type APIResponse,
  type Page,
} from '@playwright/test';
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
  const data = {
    email,
    password: PASSWORD,
    name,
    age: 30,
    // A complete profile: the API refuses member routes before onboarding.
    city: options.city ?? 'Stockholm',
    interests: ['Coffee / Fika'],
    lang: options.lang ?? 'en',
    acceptGuidelines: true,
  };
  const send = () => request.post(`${API}/auth/register`, { data });
  let response: APIResponse;
  try {
    response = await send();
  } catch (error) {
    // A pooled keep-alive socket can be closed by the API between journeys.
    // Retry once on a fresh socket; any other network failure is real.
    if (!/ECONNRESET|socket hang up|EPIPE/i.test(String(error))) throw error;
    response = await send();
  }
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
    let removed: APIResponse;
    try {
      removed = await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    } catch (error) {
      // A long test can idle the shared keep-alive socket past the API's
      // timeout. Retry once on a fresh connection; cleanup must not fail the
      // journey after all its assertions passed. Any other error is real.
      if (!/ECONNRESET|socket hang up|EPIPE/i.test(String(error))) throw error;
      const fresh = await requestFactory.newContext({ ignoreHTTPSErrors: true });
      try {
        removed = await fresh.delete(`${API}/users/me`, {
          headers: bearer(account),
          data: { password: PASSWORD, lang: 'en' },
        });
      } finally {
        await fresh.dispose();
      }
    }
    // 401/404 after a retried reset means the first DELETE reached the API but
    // its response was lost, so the account is already gone.
    expect(
      removed.ok() || removed.status() === 401 || removed.status() === 404,
      `delete ${account.user.email}`
    ).toBe(true);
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
