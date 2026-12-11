import { expect, test, type Page } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';

const ORIGIN = 'http://localhost:3344';

function cors(body: unknown, status = 200) {
  return {
    status,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': ORIGIN,
      'access-control-allow-credentials': 'true',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

async function storedSession(page: Page) {
  return page.evaluate(() => ({
    token: window.localStorage.getItem('tills_token'),
    refresh: window.localStorage.getItem('tills_refresh'),
  }));
}

test('a failing nearby request does not discard the feed and the server unread count reaches the bell', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Resilient member', { city: 'Stockholm' });

  await page.route('**/api/v1/users/nearby**', (route) =>
    route.fulfill(cors({ success: false, message: 'nearby down' }, 500))
  );
  await page.route('**/api/v1/notifications', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    return route.fulfill(
      cors({
        success: true,
        unreadCount: 7,
        data: [],
      })
    );
  });

  try {
    await useSession(page, member);
    await page.goto('/en/events');
    await expect(page.locator('article h3 button').first()).toBeVisible({ timeout: 15_000 });
    const bell = page.getByRole('button', { name: 'Notifications' });
    await expect(bell).toBeVisible({ timeout: 10_000 });
    await expect(bell).toContainText('7');
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});

test('a temporary refresh failure keeps the session and an explicit rejection clears it', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const member = await register(request, 'Refresh member', { city: 'Stockholm' });

  try {
    await useSession(page, member);
    await page.route('**/api/v1/users/me', (route) =>
      route.fulfill(cors({ success: false, message: 'expired' }, 401)),
      { times: 1 }
    );
    await page.route('**/api/v1/auth/refresh', (route) =>
      route.fulfill(cors({ success: false, message: 'temporary' }, 503)),
      { times: 1 }
    );
    await page.goto('/en/events');
    await expect(page.getByRole('button', { name: 'Sign In' }).first()).toBeVisible({
      timeout: 15_000,
    });
    const afterTemporary = await storedSession(page);
    expect(afterTemporary.token, 'the access token is not cleared on a 503').toBeTruthy();
    expect(afterTemporary.refresh, 'the refresh token is not cleared on a 503').toBeTruthy();

    await page.unroute('**/api/v1/users/me');
    await page.unroute('**/api/v1/auth/refresh');
    await page.route('**/api/v1/users/me', (route) =>
      route.fulfill(cors({ success: false, message: 'rejected' }, 401))
    );
    await page.route('**/api/v1/auth/refresh', (route) =>
      route.fulfill(cors({ success: false, message: 'rejected' }, 401))
    );
    await page.reload();
    await expect
      .poll(async () => (await storedSession(page)).token, {
        timeout: 10_000,
        message: 'a 401 refresh clears the stored access token',
      })
      .toBeNull();
    await expect
      .poll(async () => (await storedSession(page)).refresh, {
        timeout: 10_000,
        message: 'a 401 refresh clears the stored refresh token',
      })
      .toBeNull();
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});

test('a successful login envelope without a user never stores a half-signed-in session', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/login', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill(cors({ success: true, data: { token: 'partial-token' } }));
  });
  await page.goto('/en/auth/login');
  await page.locator('#login-email').fill('partial@example.test');
  await page.locator('#login-password').fill(PASSWORD);
  await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();

  await expect(
    page.locator('div[role="alert"]').filter({ hasText: 'Invalid email or password.' })
  ).toBeVisible();
  const stored = await storedSession(page);
  expect(stored.token).toBeNull();
  expect(stored.refresh).toBeNull();
});

test('a slow snapshot from the previous session cannot write into the next one', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const first = await register(request, 'Epoch first', { city: 'Stockholm' });
  const second = await register(request, 'Epoch second', { city: 'Stockholm' });
  const sender = await register(request, 'Epoch sender', { city: 'Stockholm' });
  const note = `Old-session invite ${Date.now()}`;
  const invite = await request.post(`${API}/invites`, {
    headers: bearer(sender),
    data: {
      recipientId: first.user.id,
      type: 'PLAN',
      planType: 'FIKA',
      planWhen: 'Tomorrow afternoon',
      planLocation: 'Drop Coffee, Stockholm',
      planNote: note,
    },
  });
  expect(invite.status()).toBe(201);

  let releaseFirstInvite!: () => void;
  const firstInviteGate = new Promise<void>((resolve) => {
    releaseFirstInvite = resolve;
  });
  let gated = false;
  await page.route('**/api/v1/invites**', async (route) => {
    if (route.request().method() === 'GET' && !gated) {
      gated = true;
      await firstInviteGate;
    }
    await route.continue();
  });

  try {
    await useSession(page, first);
    await page.goto('/en/events');
    // Boot has authenticated and left the loading state while its snapshot is
    // still waiting on the first invites response.
    const firstMenu = page.getByRole('button', { name: /Account menu/ });
    await expect(firstMenu).toBeVisible({ timeout: 15_000 });
    await expect(firstMenu).toHaveAttribute('aria-label', new RegExp(first.user.name));

    await firstMenu.click();
    await page.getByRole('button', { name: /Log Out/i }).click();
    await expect(page).toHaveURL(/\/en\/?$/, { timeout: 10_000 });

    await page.goto('/en/auth/login');
    await page.locator('#login-email').fill(second.user.email);
    await page.locator('#login-password').fill(PASSWORD);
    await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/events/, { timeout: 15_000 });
    const secondMenu = page.getByRole('button', { name: /Account menu/ });
    await expect(secondMenu).toHaveAttribute('aria-label', new RegExp(second.user.name));

    // Let the stale first-session snapshot resolve after the second session is
    // already mounted. It must be dropped by the session epoch.
    releaseFirstInvite();
    await page.goto('/en/invites');
    await expect(page.getByText(note, { exact: false })).toHaveCount(0);
    await expect(page.getByTestId('invite-card')).toHaveCount(0);
  } finally {
    for (const account of [second, first, sender]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});

test('a login started while the boot request is in flight clears loading and wins the session', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const first = await register(request, 'Boot race first', { city: 'Stockholm' });
  const second = await register(request, 'Boot race second', { city: 'Stockholm' });
  let releaseBoot!: () => void;
  const bootGate = new Promise<void>((resolve) => {
    releaseBoot = resolve;
  });
  let bootGated = false;
  await page.route('**/api/v1/users/me', async (route) => {
    if (route.request().method() === 'GET' && !bootGated) {
      bootGated = true;
      await bootGate;
    }
    await route.continue();
  });

  try {
    await useSession(page, first);
    const bootResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/users/me'
    );
    await page.goto('/en/auth/login');
    await expect(page.locator('#login-email')).toBeVisible({ timeout: 15_000 });
    await page.locator('#login-email').fill(second.user.email);
    await page.locator('#login-password').fill(PASSWORD);
    await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
    // Login is newer than the boot request, so navigation waits until that
    // boot resolves and clears loading. A guard that returns without clearing
    // would leave this page stuck here.
    releaseBoot();
    await bootResponse;
    await expect(page).toHaveURL(/\/en\/events/, { timeout: 15_000 });
    const menu = page.getByRole('button', { name: /Account menu/ });
    await expect(menu).toHaveAttribute('aria-label', new RegExp(second.user.name));
    await expect(menu).toBeVisible();
  } finally {
    releaseBoot();
    for (const account of [second, first]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
