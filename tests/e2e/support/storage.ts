import { expect, type Page } from '@playwright/test';

/**
 * Cookie mode keeps both tokens in memory and the refresh token in an
 * HttpOnly cookie. Assert the exact legacy keys and any other token-shaped key,
 * so a future implementation cannot pass by simply renaming its storage key.
 */
export async function expectNoAuthStorage(page: Page): Promise<void> {
  const storage = await page.evaluate(() => ({
    local: Object.fromEntries(Object.entries(localStorage)),
    session: Object.fromEntries(Object.entries(sessionStorage)),
  }));
  const keys = [...Object.keys(storage.local), ...Object.keys(storage.session)];
  expect(
    keys.filter((key) => /token|refresh/i.test(key)),
    'web storage contains an auth-like key'
  ).toEqual([]);
  expect(storage.local.tills_token).toBeUndefined();
  expect(storage.local.tills_refresh).toBeUndefined();
  expect(storage.session.tills_token).toBeUndefined();
  expect(storage.session.tills_refresh).toBeUndefined();
}
