import { expect, test } from '@playwright/test';

/**
 * Seeded sample content must never pass itself off as a real gathering.
 *
 * The database row carries `isDemo`, the API echoes it, and one component turns
 * that flag into a language-correct label. These tests check the two halves: the
 * public feed is either free of sample rows or announces them in the raw HTML,
 * and a row that is flagged is labelled in the interface.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';

const DEMO_LABEL = { fa: 'دادهٔ نمایشی', sv: 'Demodata', en: 'Demo data' } as const;

// Every document that can show the feed: the three landings and the three
// events screens. Each one has to announce sample rows in its own language.
const PAGES = [
  { path: '/', label: DEMO_LABEL.fa },
  { path: '/en', label: DEMO_LABEL.en },
  { path: '/sv', label: DEMO_LABEL.sv },
  { path: '/events', label: DEMO_LABEL.fa },
  { path: '/en/events', label: DEMO_LABEL.en },
  { path: '/sv/events', label: DEMO_LABEL.sv },
];

test('the public feed either has no sample rows or labels them in the raw HTML', async ({
  request,
}) => {
  let response;
  try {
    response = await request.get(`${API}/events?limit=100&_=${Date.now()}`);
  } catch {
    test.skip(true, 'API is not running; start the backend to test real data');
    return;
  }
  test.skip(response.status() !== 200, 'API is not running; start the backend to test real data');

  const json = await response.json();
  const events = Array.isArray(json.data) ? json.data : [];

  // Every row has to say what it is; an absent flag would let a client guess.
  for (const event of events) {
    expect(typeof event.isDemo, `isDemo flags "${event.title}"`).toBe('boolean');
  }

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  for (const { path, label } of PAGES) {
    const html = await (await request.get(path)).text();
    // The flight payload serializes every fetched event as a prop, so only the
    // markup (without scripts) says what the visitor actually sees.
    const markup = html.replace(/<script[\s\S]*?<\/script>/g, '');

    const demoOnPage = events.some(
      (event: { title: string; isDemo: boolean }) =>
        event.isDemo === true && markup.includes(escapeHtml(event.title))
    );

    expect(
      markup.includes(label),
      demoOnPage
        ? `${path} renders seeded sample content and must say so`
        : `${path} renders no seeded sample content and must not claim otherwise`
    ).toBe(demoOnPage);
  }
});

test('the events page labels sample rows in the visitor language and stays quiet otherwise', async ({
  page,
  request,
}) => {
  let response;
  try {
    response = await request.get(`${API}/events?limit=100&_=${Date.now()}`);
  } catch {
    test.skip(true, 'API is not running; start the backend to test real data');
    return;
  }
  test.skip(response.status() !== 200, 'API is not running; start the backend to test real data');

  const events: { id: string; title: string; isDemo: boolean }[] = (await response.json()).data;
  const hasDemo = events.some((event) => event.isDemo === true);

  await page.goto('/events');
  const banner = page.getByRole('note');

  if (hasDemo) {
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(DEMO_LABEL.fa);
    // The card itself is marked too, so a single screenshot cannot mislead.
    await expect(page.getByText('نمایشی', { exact: true }).first()).toBeVisible();

    // Opening the sample row must keep the label in the dialog.
    const demoEvent = events.find((event) => event.isDemo)!;
    await page.getByRole('button', { name: demoEvent.title, exact: false }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(DEMO_LABEL.fa);
    await page.keyboard.press('Escape');
  } else {
    await expect(banner).toHaveCount(0);
    await expect(page.getByText('نمایشی', { exact: true })).toHaveCount(0);
  }
});
