import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register } from './support/accounts';
import { serverNow } from './support/clock';
import { COOKIE_URL } from './support/cookie-matrix';
import { deleteMember, signIn } from './support/session';
import { expectNoAuthStorage } from './support/storage';

/**
 * Short-TTL profile only. The entrypoint restarts the API with
 * JWT_ACCESS_EXPIRES_IN=8s and sets ACCESS_TOKEN_TTL_SECONDS=8 for this spec.
 * A normal matrix run skips it instead of proving nothing.
 */
const TTL_SECONDS = Number(process.env.ACCESS_TOKEN_TTL_SECONDS || '0');

function claimsOf(token: string): { iat: number; exp: number } {
  const payload = token.split('.')[1];
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
    iat: number;
    exp: number;
  };
}

test('access-token expiry silently refreshes and the realtime socket reconnects as the member', async ({
  page,
  context,
  request,
}) => {
  test.skip(
    !Number.isFinite(TTL_SECONDS) || TTL_SECONDS <= 0,
    'short access-token TTL profile is not active'
  );
  test.setTimeout(120_000);

  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const member = await register(request, 'Expiry member', { city: 'Stockholm' });
  let senderEmail = '';
  try {
    let socketConnections = 0;
    let socketDisconnects = 0;
    const socketAuthErrors: string[] = [];
    page.on('console', (message) => {
      const text = message.text();
      if (text.includes('Socket.IO connected successfully')) socketConnections += 1;
      if (text.includes('Socket.IO disconnected')) socketDisconnects += 1;
      if (text.includes('connect_error')) socketAuthErrors.push(text);
    });

    const { token } = await signIn(page, member.user.email);
    const claims = claimsOf(token);
    expect(claims.exp - claims.iat, 'the API used the short TTL profile').toBe(TTL_SECONDS);

    const account = page.getByRole('button', { name: new RegExp(member.user.name) });
    await expect.poll(() => socketConnections).toBeGreaterThan(0);
    await expectNoAuthStorage(page);

    const cookieBefore = (await context.cookies(COOKIE_URL)).find(
      (cookie) => cookie.name === 'tills_refresh'
    );
    expect(cookieBefore, 'the login cookie exists before expiry').toBeTruthy();

    const readAllStatuses: number[] = [];
    page.on('response', (response) => {
      if (new URL(response.url()).pathname === '/api/v1/notifications/read-all') {
        readAllStatuses.push(response.status());
      }
    });

    // The access token, not a cookie, is what expires. Wait on the API clock,
    // never on a guessed sleep, until the signed exp claim is in the past.
    await expect
      .poll(() => serverNow(request), {
        message: 'the API clock must pass the access-token exp claim',
        timeout: (TTL_SECONDS + 20) * 1000,
        intervals: [250, 500, 1_000],
      })
      .toBeGreaterThan(claims.exp * 1000 + 1_000);

    // Opening the bell issues POST /notifications/read-all. The in-memory bearer
    // is now expired, so the transport must refresh and retry without a form.
    const connectionsBeforeRefresh = socketConnections;
    const disconnectsBeforeRefresh = socketDisconnects;
    const refreshResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/refresh'
    );
    await page.getByRole('button', { name: 'Notifications' }).click();
    const refreshed = await refreshResponse;
    expect(refreshed.status(), 'the refresh cookie minted a new access token').toBe(200);

    await expect.poll(() => readAllStatuses.includes(200)).toBe(true);
    expect(
      readAllStatuses.includes(401),
      'the expired bearer was rejected once before the retry'
    ).toBe(true);
    await expect(account).toBeVisible();
    await expect(page).not.toHaveURL(/\/auth\/login/);

    const setCookie = (await refreshed.headersArray())
      .filter(
        (header) =>
          header.name.toLowerCase() === 'set-cookie' && header.value.includes('tills_refresh=')
      )
      .map((header) => header.value)[0];
    expect(setCookie, 'the refresh response rotated the cookie').toBeTruthy();
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/Secure/);
    expect(setCookie).toMatch(/SameSite=Strict/);
    expect(setCookie).toMatch(/Path=\/api\/v1\/auth/);

    const cookieAfter = (await context.cookies(COOKIE_URL)).find(
      (cookie) => cookie.name === 'tills_refresh'
    );
    expect(cookieAfter, 'the rotated cookie is stored').toBeTruthy();
    expect(cookieAfter!.value).not.toBe(cookieBefore!.value);
    expect(cookieAfter!.httpOnly).toBe(true);
    expect(cookieAfter!.secure).toBe(true);
    expect(cookieAfter!.path).toBe('/api/v1/auth');
    await expectNoAuthStorage(page);

    // Rotating the access token must replace the live Socket.IO connection,
    // not only mutate socket.auth on the old transport. The invite below then
    // proves the new handshake authenticated as the member, not as a guest.
    await expect
      .poll(() => socketDisconnects, {
        message: 'the token refresh must disconnect the old socket',
        timeout: 15_000,
      })
      .toBeGreaterThan(disconnectsBeforeRefresh);
    await expect
      .poll(() => socketConnections, {
        message: 'the socket reconnects with the refreshed token',
        timeout: 30_000,
        intervals: [250, 500, 1_000],
      })
      .toBeGreaterThan(connectionsBeforeRefresh);
    expect(socketAuthErrors, 'the reconnect rejected an expired socket token').toEqual([]);

    // A guest socket would connect but not receive this member-only event. The
    // notification row therefore proves the new access token authenticated it.
    const sender = await register(request, 'Expiry sender', { city: 'Stockholm' });
    senderEmail = sender.user.email;
    const invited = await request.post(`${API}/invites`, {
      headers: bearer(sender),
      data: {
        recipientId: member.user.id,
        type: 'PLAN',
        planType: 'Coffee / Fika',
        planWhen: 'This weekend',
        planLocation: 'Drop Coffee, Stockholm',
        planNote: `Expiry realtime ${stamp}`,
      },
    });
    expect(invited.status(), 'the sender creates a real notification').toBe(201);

    const panel = page.locator('#notifications-panel');
    if (!(await panel.isVisible())) {
      await page.getByRole('button', { name: 'Notifications' }).click();
    }
    await expect(
      panel.getByRole('link', { name: new RegExp(sender.user.name) }),
      'the authenticated socket delivered the new notification'
    ).toBeVisible({ timeout: 20_000 });
  } finally {
    await deleteMember(request, member.user.email, PASSWORD);
    if (senderEmail) await deleteMember(request, senderEmail, PASSWORD);
  }
});
