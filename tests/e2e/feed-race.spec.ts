import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';
import { verifyHost } from './verify-host';

const ORIGIN = 'http://localhost:3344';

function eventsPage(data: unknown[], nextCursor: string | null) {
  return {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': ORIGIN,
      'access-control-allow-credentials': 'true',
    },
    body: JSON.stringify({ success: true, data, pagination: { nextCursor } }),
  };
}

test('a slow result from an older feed filter cannot replace the newer filter', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const host = await register(request, 'Feed race host', { city: 'Stockholm' });
  expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
  const guest = await register(request, 'Feed race guest', { city: 'Stockholm' });
  const alpha = `Alpha race ${Date.now()}`;
  const beta = `Beta race ${Date.now()}`;

  const create = (title: string) =>
    request.post(`${API}/events`, {
      headers: bearer(host),
      data: {
        title,
        category: 'FIKA',
        startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        city: 'Stockholm',
        venue: 'Drop Coffee, Stockholm',
        imageUrl: '/assets/images/event-placeholder.png',
        description: '[PW] Feed race browser fixture.',
        joinPolicy: 'OPEN',
      },
    });
  const [alphaResponse, betaResponse] = await Promise.all([create(alpha), create(beta)]);
  expect(alphaResponse.status()).toBe(201);
  expect(betaResponse.status()).toBe(201);

  let releaseAlpha!: () => void;
  const alphaGate = new Promise<void>((resolve) => {
    releaseAlpha = resolve;
  });
  await page.route('**/api/v1/events?**', async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('q') === alpha) await alphaGate;
    await route.continue();
  });

  try {
    await useSession(page, guest);
    // The member snapshot replaces the server-rendered feed. Let it land before
    // searching, or it can detach the filtered card mid-interaction under load.
    const memberFeed = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        response.request().method() === 'GET' &&
        url.pathname.replace(/\/$/, '') === '/api/v1/events' &&
        url.searchParams.get('limit') === '100' &&
        !url.searchParams.has('q')
      );
    });
    await page.goto('/en/events');
    await memberFeed;
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
      timeout: 15_000,
    });
    const search = page.getByRole('searchbox', { name: /Search events/ });
    await expect(search).toBeVisible({ timeout: 15_000 });

    const oldRequest = page.waitForRequest(
      (outbound) =>
        outbound.method() === 'GET' &&
        new URL(outbound.url()).searchParams.get('q') === alpha
    );
    await search.fill(alpha);
    await oldRequest;

    const newResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/events' &&
        new URL(response.url()).searchParams.get('q') === beta
    );
    await search.fill(beta);
    expect((await newResponse).status()).toBe(200);
    const betaCard = page.locator('article', { hasText: beta }).first();
    await expect(betaCard).toBeVisible({ timeout: 15_000 });

    const oldResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).searchParams.get('q') === alpha
    );
    releaseAlpha();
    await oldResponse;
    await expect
      .poll(async () => page.locator('article', { hasText: alpha }).count(), {
        timeout: 5_000,
        message: 'the stale Alpha response must not overwrite the Beta filter',
      })
      .toBe(0);
    await expect(betaCard).toBeVisible();
  } finally {
    for (const account of [guest, host]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});

test('cursor reset, load-more de-duplication and RSVP merge use the current filtered page', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const guest = await register(request, 'Paged feed guest', { city: 'Stockholm' });
  const sampleResponse = await request.get(`${API}/events?limit=10`);
  const sampleRows = (await sampleResponse.json()).data as Array<Record<string, unknown>>;
  const sample = sampleRows.find((row) => !row.cancelledAt) ?? sampleRows[0];
  expect(sample, 'the seed has at least one event to clone').toBeTruthy();
  const base = {
    ...sample,
    startsAt: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString(),
    cancelledAt: null,
    isGoing: false,
    rsvpStatus: null,
    attendeeCount: 1,
  };
  const first = { ...base, id: 'paged-fixture-first', title: 'Paged fixture first' };
  const second = { ...base, id: 'paged-fixture-second', title: 'Paged fixture second' };
  const firstGoing = { ...first, isGoing: true, rsvpStatus: 'APPROVED', attendeeCount: 2 };
  let firstPageCalls = 0;
  await page.route('**/api/v1/events?**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname !== '/api/v1/events') return route.continue();
    const q = url.searchParams.get('q');
    const cursor = url.searchParams.get('cursor');
    if (q === 'paged-other') return route.fulfill(eventsPage([], null));
    if (q === 'paged-race' && !cursor) {
      firstPageCalls += 1;
      return route.fulfill(
        eventsPage(firstPageCalls >= 3 ? [firstGoing] : [first], 'cursor-1')
      );
    }
    if (q === 'paged-race' && cursor === 'cursor-1') {
      return route.fulfill(eventsPage([firstGoing, first, second], null));
    }
    return route.continue();
  });
  await page.route('**/api/v1/events/paged-fixture-first/rsvp', (route) =>
    route.fulfill({
      status: 200,
      headers: {
        'content-type': 'application/json',
        'access-control-allow-origin': ORIGIN,
        'access-control-allow-credentials': 'true',
      },
      body: JSON.stringify({
        success: true,
        data: { isGoing: true, rsvpStatus: 'APPROVED', attendeeCount: 2 },
      }),
    })
  );

  try {
    await useSession(page, guest);
    const memberFeed = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        response.request().method() === 'GET' &&
        url.pathname.replace(/\/$/, '') === '/api/v1/events' &&
        url.searchParams.get('limit') === '100' &&
        !url.searchParams.has('q')
      );
    });
    await page.goto('/en/events');
    await memberFeed;
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
      timeout: 15_000,
    });
    const search = page.getByRole('searchbox', { name: /Search events/ });
    await expect(search).toBeVisible({ timeout: 15_000 });

    const firstPage = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).searchParams.get('q') === 'paged-race'
    );
    await search.fill('paged-race');
    await firstPage;
    await expect(page.getByRole('button', { name: 'Load more' })).toBeVisible();

    // A new filter starts without the old cursor; Load more disappears until
    // that filter produces its own cursor.
    const otherRequest = page.waitForRequest(
      (outbound) =>
        outbound.method() === 'GET' &&
        new URL(outbound.url()).searchParams.get('q') === 'paged-other'
    );
    await search.fill('paged-other');
    const otherURL = new URL((await otherRequest).url());
    expect(otherURL.searchParams.get('cursor')).toBeNull();
    await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);

    const resetPage = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).searchParams.get('q') === 'paged-race'
    );
    await search.fill('paged-race');
    await resetPage;
    const loadMore = page.getByRole('button', { name: 'Load more' });
    await expect(loadMore).toBeVisible();
    const nextPage = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).searchParams.get('cursor') === 'cursor-1'
    );
    await loadMore.click();
    await nextPage;
    await expect(page.locator('article', { hasText: first.title })).toHaveCount(1);
    await expect(page.locator('article', { hasText: second.title })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);

    const card = page.locator('article', { hasText: first.title }).first();
    await card.getByRole('button', { name: new RegExp(`Join.*${first.title}`) }).click();
    await expect(card.getByRole('button', { name: new RegExp(`Going.*${first.title}`) })).toBeVisible();
    expect(firstPageCalls).toBeGreaterThanOrEqual(2);
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(guest),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});
