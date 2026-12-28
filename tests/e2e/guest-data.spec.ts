import { expect, test, type APIRequestContext } from '@playwright/test';
import { verifyHost } from './verify-host';

/**
 * The regression this guards against: with the API down, a visitor was shown
 * invented gatherings ("Södermalm Bar Hopping", "Gothenburg Slottsskogen
 * Walk") that looked exactly like real ones. The feed must only ever contain
 * rows that came from the API.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';

// Titles that only ever existed in the deleted client fixtures.
const FIXTURE_ONLY_TITLES = [
  'Gothenburg Slottsskogen Walk & Fika',
  'دورهمی بازی مافیا و چای',
];

/**
 * The database seed is demo-only and off by default, so this suite creates the
 * one event it needs instead of depending on sample rows. A feed that already
 * has content is used as-is.
 */
async function firstEventTitle(request: APIRequestContext): Promise<string> {
  let feed;
  try {
    feed = await request.get(`${API}/events?limit=3&_=${Date.now()}`);
  } catch {
    test.skip(true, 'API is not running; start the backend to test real data');
    return '';
  }
  test.skip(feed.status() !== 200, 'API is not running; start the backend to test real data');

  const json = await feed.json();
  if (Array.isArray(json.data) && json.data.length > 0) {
    return json.data[0].title;
  }

  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const register = await request.post(`${API}/auth/register`, {
    data: {
      email: `pw.guest.${stamp}@example.test`,
      password: 'Playwright-pass1!',
      name: 'Playwright Guest Test',
      city: 'Stockholm',
      interests: ['Coffee / Fika'],
      age: 30,
      lang: 'en',
      acceptGuidelines: true,
    },
  });
  expect(register.status(), 'register a throwaway host account').toBe(201);
  const token = (await register.json()).data.token as string;
  const verified = await verifyHost(request, token);
  test.skip(
    !verified,
    'hosting requires a confirmed email; run the API with MAIL_TRANSPORT=file and set MAIL_DIR'
  );

  const title = `Playwright gathering ${stamp}`;
  // The public feed only carries events that can still be attended, so the
  // fixture event starts in the future — the same rule the UI enforces.
  const startsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const created = await request.post(`${API}/events`, {
    headers: { authorization: `Bearer ${token}` },
    data: {
      title,
      category: 'FIKA',
      startsAt,
      city: 'Stockholm',
      venue: 'Drop Coffee, Stockholm',
      imageUrl:
        'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80',
      description: '[PW] Created by the Playwright smoke test so the feed is real data.',
    },
  });
  expect(created.status(), 'create one real event').toBe(201);
  return title;
}

test('a guest sees the events that are actually in the database', async ({ page, request }) => {
  const title = await firstEventTitle(request);

  await page.goto('/events');
  // The server HTML can be a cached snapshot of an earlier request. The client
  // refetches the feed on mount; wait for that live answer before judging which
  // cards are on screen.
  await page
    .waitForResponse(
      (res) => res.url().includes('/api/v1/events') && res.request().method() === 'GET',
      { timeout: 10_000 }
    )
    .catch(() => undefined);

  const feed = await request.get(`${API}/events?limit=100&_=${Date.now()}`);
  const apiTitles: string[] = (await feed.json()).data.map((event: { title: string }) => event.title);

  await expect(page.getByText(apiTitles[0], { exact: false }).first()).toBeVisible();
  await expect(page.getByText(title, { exact: false }).first()).toBeVisible();
  await expect(page.locator('article h3').first()).toBeVisible();

  // Nothing on the page may be invented: every card title has to be an API row.
  // Poll while the client replaces the server snapshot with its fresh fetch.
  await expect
    .poll(
      async () => {
        const cardTitles = await page.locator('article h3').allInnerTexts();
        return cardTitles.map((cardTitle) => cardTitle.trim()).filter((t) => !apiTitles.includes(t));
      },
      { message: 'every card title must be a row the API returned', timeout: 5000 }
    )
    .toEqual([]);

  for (const fixture of FIXTURE_ONLY_TITLES) {
    await expect(page.getByText(fixture, { exact: false })).toHaveCount(0);
  }

  // A signed-out visitor may read an event, but the safety actions need a
  // session. Showing them only produced a failed request and an error toast.
  await page.locator('article h3').first().click();
  const detail = page.getByRole('dialog');
  await expect(detail).toBeVisible();
  await expect(
    detail.getByRole('button', {
      name: /Block host|بلاک میزبان|Blockera värd|Report event|گزارش رویداد|Anmäl evenemang/,
    })
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);
});

test('a failed search keeps the current results and never invents events', async ({
  page,
  request,
}) => {
  await firstEventTitle(request);

  await page.goto('/events');

  // Capture the whole list, not just the first card: another spec can create a
  // newer event in this shared database while this test is running, and the
  // invariant that matters is that a failed search keeps the current results
  // instead of replacing them.
  const cardTitles = page.locator('article h3');
  await expect(cardTitles.first()).toBeVisible();
  const beforeFailure = (await cardTitles.allInnerTexts()).map((title) => title.trim());

  // The debounced search calls the API; make every call fail. Wait for that
  // request instead of sleeping through the debounce.
  await page.route('**/api/v1/events**', (route) => route.abort('failed'));
  const failedSearch = page.waitForRequest(
    (request) =>
      request.url().includes('/api/v1/events') &&
      request.url().includes('q=zzzz-no-such-event')
  );
  await page.getByRole('searchbox', { name: /جستجوی ایونت|Search events/ }).fill('zzzz-no-such-event');
  await failedSearch;

  await expect(cardTitles.first()).toBeVisible();
  const afterFailure = (await cardTitles.allInnerTexts()).map((title) => title.trim());
  // Another spec may create a real event while this test runs; that is not an
  // invented result. Every result from before the failed search must survive,
  // and no demo fixture may appear.
  expect(afterFailure).toEqual(expect.arrayContaining(beforeFailure));
  expect(afterFailure.length).toBeGreaterThanOrEqual(beforeFailure.length);
  expect(afterFailure).not.toContain('zzzz-no-such-event');
  for (const fixture of FIXTURE_ONLY_TITLES) {
    await expect(page.getByText(fixture, { exact: false })).toHaveCount(0);
  }
});

test('the client bundle contains no demo fixtures', async () => {
  // A source-level check, because the fixtures' only symptom was data that
  // looked real. `lib/mockData.ts` and every INITIAL_* import must stay gone.
  const { readFile, readdir, access } = await import('node:fs/promises');
  const path = await import('node:path');

  const apiDir = path.join(process.cwd(), 'lib/api-client');
  const apiSources = await Promise.all(
    (await readdir(apiDir))
      .filter((name) => name.endsWith('.ts'))
      .map((name) => readFile(path.join(apiDir, name), 'utf8'))
  );
  apiSources.push(await readFile(path.join(process.cwd(), 'lib/api.ts'), 'utf8'));
  const apiSource = apiSources.join('\n');
  expect(apiSource).not.toContain('mockData');
  expect(apiSource).not.toContain('INITIAL_');

  await expect(
    access(path.join(process.cwd(), 'lib/mockData.ts')).then(
      () => 'present',
      () => 'missing'
    )
  ).resolves.toBe('missing');
});
