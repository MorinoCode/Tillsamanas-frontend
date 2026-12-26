import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * WCAG 2.1 A/AA smoke: no serious or critical axe violation on the screens a
 * visitor reaches before signing in. Rows are reported individually so a
 * failure names the rule and the element instead of "something is wrong".
 */
const PAGES = [
  '/',
  '/en',
  '/sv',
  '/events',
  '/en/events',
  '/en/privacy',
  '/en/account-deletion',
  '/this-page-does-not-exist',
];

for (const path of PAGES) {
  test(`no serious axe violations on ${path}`, async ({ page }) => {
    await page.goto(path);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const blocking = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical'
    );

    expect(
      blocking.map((violation) => ({
        rule: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
      }))
    ).toEqual([]);
  });
}

test('keyboard users can skip the navigation', async ({ page }) => {
  await page.goto('/en');
  await page.keyboard.press('Tab');

  const skipLink = page.getByRole('link', { name: /Skip to content/ });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('the skip link is written in the page language only', async ({ page }) => {
  // It used to be a bilingual Persian/English string on every locale.
  for (const [path, name] of [
    ['/', 'پرش به محتوای اصلی'],
    ['/sv', 'Gå till huvudinnehållet'],
    ['/en', 'Skip to content'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
  }
});

test('the profile menu is a real disclosure: aria-expanded, Escape, focus return', async ({
  page,
  request,
}) => {
  // Sign in through the API, then inject the token the way the app stores it.
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';
  const email = `a11y.${Date.now()}@example.test`;
  const register = await request.post(`${api}/auth/register`, {
    data: {
      email,
      password: 'A11y-passw0rd!',
      name: 'A11y Tester',
      age: 30,
      acceptGuidelines: true,
    },
  });
  test.skip(register.status() !== 201, 'API is not running; start the backend to test the menu');
  const { token } = (await register.json()).data;

  // A registered account without a city is mid-onboarding, and that dialog
  // covers the header by design. Finish onboarding through the API first.
  await request.put(`${api}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { city: 'Stockholm' },
  });

  await page.addInitScript((value) => {
    window.localStorage.setItem('tills_token', value);
  }, token);

  await page.goto('/en/events');

  const trigger = page.getByRole('button', { name: /Account menu/ });
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#profile-disclosure')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.locator('#profile-disclosure')).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});
