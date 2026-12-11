import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';

/**
 * Two irreversible profile actions only ever ran through the API (or not at
 * all): the data export download and the password-confirmed account deletion.
 * This drives both from the profile screen, including the rejected-password
 * branch, and checks the account really is gone afterwards.
 */
test('a member downloads their data and deletes the account from the profile', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Account owner', { city: 'Stockholm' });
  await useSession(page, member);

  const profile = page.waitForResponse(
    (response) =>
      /\/api\/v1\/users\/me(\?|$)/.test(response.url()) &&
      response.request().method() === 'GET'
  );
  await page.goto('/en/profile');
  await profile.catch(() => undefined);

  // The export is a real file, named by the server, containing this member.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data', exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^tillsamanas-export-\d{4}-\d{2}-\d{2}\.json$/);
  const stream = await file.createReadStream();
  let body = '';
  for await (const chunk of stream) body += chunk.toString();
  const exported = JSON.parse(body) as Record<string, unknown>;
  expect(JSON.stringify(exported)).toContain(member.user.email);
  expect(JSON.stringify(exported)).toContain(member.user.id);
  expect(Array.isArray(exported.reports), 'the export has the reports family').toBe(true);
  expect(Array.isArray(exported.notifications), 'the export has the notifications family').toBe(true);
  expect(Array.isArray(exported.sessions), 'the export has the sessions family').toBe(true);
  await expect(page.getByText('Your data file was downloaded.')).toBeVisible();

  // Deletion is refused for a wrong password, then accepted for the right one.
  await page.getByRole('button', { name: 'Delete my account', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete the account?' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Password', { exact: true }).fill('Wrong-password1!');
  await dialog.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(dialog.getByRole('alert')).toContainText('That password is not correct.');
  expect(
    await page.evaluate(() => window.localStorage.getItem('tills_token'))
  ).toBe(member.token);

  const deleted = page.waitForResponse(
    (response) =>
      response.request().method() === 'DELETE' &&
      /\/api\/v1\/users\/me$/.test(new URL(response.url()).pathname)
  );
  await dialog.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Delete permanently' }).click();
  expect((await deleted).status(), 'the browser deletes the account').toBe(200);

  // Signed out, tokens gone, and the old credentials no longer work.
  await expect(page.getByRole('button', { name: 'Sign In' }).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: /Account menu/ })).toHaveCount(0);
  expect(
    await page.evaluate(() => window.localStorage.getItem('tills_token'))
  ).toBeNull();

  const me = await request.get(`${API}/users/me`, { headers: bearer(member) });
  expect(me.status(), 'the revoked token is refused').toBe(401);
  const login = await request.post(`${API}/auth/login`, {
    data: { email: member.user.email, password: PASSWORD },
  });
  expect(login.status(), 'the deleted account cannot sign in').toBe(401);
});
