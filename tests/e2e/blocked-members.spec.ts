import { expect, test } from '@playwright/test';
import {
  API,
  bearer,
  deleteAccounts,
  register,
  useSession,
} from './support/accounts';

const LONG_LABEL = 'Blocked target with a very long name for narrow screens';

test('a member finds a blocked member in settings and unblocks them', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Blocked manager', { city: 'Stockholm' });
  const target = await register(request, LONG_LABEL, { city: 'Stockholm' });
  const accounts = [member, target];

  try {
    const blocked = await request.post(`${API}/users/${target.user.id}/block`, {
      headers: bearer(member),
    });
    expect(blocked.status(), 'block the target before opening settings').toBe(201);

    await useSession(page, member);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Tillsamanas settings' });

    const listed = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/users/me/blocks'
    );
    await dialog.getByRole('button', { name: 'Manage blocked members' }).click();
    expect((await listed).status(), 'the API lists blocked members').toBe(200);

    const list = dialog.getByRole('list', { name: 'Blocked members' });
    await expect(list.getByText(target.user.name)).toBeVisible();

    page.once('dialog', async (native) => {
      expect(native.message()).toBe(`Unblock ${target.user.name}?`);
      await native.accept();
    });
    const unblocked = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        new URL(response.url()).pathname === `/api/v1/users/${target.user.id}/block`
    );
    await list.getByRole('button', { name: `Unblock: ${target.user.name}` }).click();
    expect((await unblocked).status(), 'the unblock reaches the API').toBe(200);
    await expect(page.getByText('Member unblocked.').first()).toBeVisible();
    await expect(list.getByText(target.user.name)).toHaveCount(0);
    await expect(dialog.getByText('You have not blocked anyone yet.')).toBeVisible();

    const remaining = await request.get(`${API}/users/me/blocks`, {
      headers: bearer(member),
    });
    expect(remaining.status(), 'the list is readable').toBe(200);
    expect((await remaining.json()).count, 'the block is gone').toBe(0);

    const nearby = await request.get(`${API}/users/nearby?limit=60`, {
      headers: bearer(member),
    });
    expect(nearby.status(), 'nearby is readable').toBe(200);
    expect(
      ((await nearby.json()).data as Array<{ id: string }>).some(
        (row) => row.id === target.user.id
      ),
      'the unblocked member is discoverable again'
    ).toBe(true);

    // A failed read is not shown as an empty list. Retry returns the real list.
    await page.route('**/api/v1/users/me/blocks', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Blocks unavailable' }),
      })
    );
    await dialog.getByRole('button', { name: 'Hide list' }).click();
    await dialog.getByRole('button', { name: 'Manage blocked members' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Could not load blocked members. Try again.');
    await page.unroute('**/api/v1/users/me/blocks');
    await dialog.getByRole('button', { name: 'Try again' }).click();
    await expect(
      dialog.getByText('You have not blocked anyone yet.')
    ).toBeVisible();
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('the blocked list fits a long name at 375, 768, 1280 and 1440', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Blocked responsive', { city: 'Stockholm' });
  const target = await register(request, LONG_LABEL, { city: 'Stockholm' });
  const accounts = [member, target];

  try {
    const blocked = await request.post(`${API}/users/${target.user.id}/block`, {
      headers: bearer(member),
    });
    expect(blocked.status()).toBe(201);
    await useSession(page, member);

    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/en/profile');
      await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
      await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
      const dialog = page.getByRole('dialog', { name: 'Tillsamanas settings' });
      await dialog.getByRole('button', { name: 'Manage blocked members' }).click();
      const row = dialog.getByRole('listitem').filter({ hasText: target.user.name });
      await expect(row).toHaveCount(1);
      await row.getByRole('button', { name: `Unblock: ${target.user.name}` }).scrollIntoViewIfNeeded();

      expect(
        await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth),
        `settings dialog has no horizontal overflow at ${width}px`
      ).toBe(true);
      expect(
        await row.evaluate((element) => element.scrollWidth <= element.clientWidth),
        `blocked row wraps at ${width}px`
      ).toBe(true);
      const button = row.getByRole('button', { name: `Unblock: ${target.user.name}` });
      expect(
        (await button.boundingBox())?.height ?? 0,
        `unblock target is at least 44px at ${width}px`
      ).toBeGreaterThanOrEqual(44);
    }
  } finally {
    await deleteAccounts(request, accounts);
  }
});
