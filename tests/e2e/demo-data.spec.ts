import { expect, test } from '@playwright/test';

/**
 * Seeded sample content must never pass itself off as a real gathering.
 *
 * The database row carries `isDemo`, the API echoes it, and one component turns
 * that flag into a language-correct label. These tests check that every
 * row carries the flag and that opening a flagged row labels it. The landings,
 * the cards and the events page carry no label, by product decision.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';

const DEMO_LABEL = 'دادهٔ نمایشی';

test('the detail dialog labels a sample row in the visitor language', async ({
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
  // An absent flag would let a client guess.
  for (const event of events) {
    expect(typeof event.isDemo, `isDemo flags "${event.title}"`).toBe('boolean');
  }
  const demoEvent = events.find((event) => event.isDemo);

  await page.goto('/events');
  await expect(page.getByRole('note')).toHaveCount(0);
  if (!demoEvent) return;

  await page.getByRole('button', { name: demoEvent.title, exact: false }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(DEMO_LABEL);
});
