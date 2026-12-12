import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { type Account, deleteAccounts, register, useSession } from './support/accounts';
import { RESPONSIVE_WIDTHS } from './support/viewports';

/**
 * Every page the flow touches gets the same checks at phone, tablet, desktop
 * and wide desktop widths in all three locales: no document-level horizontal
 * scroll, a single h1, no axe violation, and no English fallback on the
 * non-English page.
 *
 * The checks collect failures with soft assertions so one page cannot hide the
 * rest of the matrix.
 */
const LOCALES = [
  { lang: 'fa', prefix: '' },
  { lang: 'sv', prefix: '/sv' },
  { lang: 'en', prefix: '/en' },
] as const;

const GUEST_ROUTES = [
  '/',
  '/events',
  '/auth/login',
  '/auth/register',
  '/auth/forgot',
  '/auth/reset',
  '/auth/verify',
  '/auth/email-change',
  '/guidelines',
  '/privacy',
  '/this-page-does-not-exist',
] as const;

const MEMBER_ROUTES = ['/events', '/nearby', '/invites', '/chat', '/profile'] as const;

const ENGLISH_FALLBACKS = [
  'Events in Sweden',
  'Discover concerts',
  'Sign in to your account',
  'Create a new Tillsamanas account',
  'Request a password reset link',
  'Community guidelines',
  'Privacy and data',
  'No events match this search',
  'Nobody nearby right now',
  'No invites in this section yet',
  'No conversations yet',
];

function urlFor(prefix: string, route: string): string {
  if (route === '/') return prefix || '/';
  return `${prefix}${route}`;
}

async function auditPage(
  page: Page,
  input: { lang: 'fa' | 'sv' | 'en'; prefix: string; route: string; width: number; actor: string }
): Promise<void> {
  const { lang, prefix, route, width, actor } = input;
  const path = urlFor(prefix, route);
  const label = `${actor} ${lang} ${width}px ${path}`;

  await page.setViewportSize({ width, height: 900 });
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  expect.soft(response?.status(), `${label} returns a page`).toBeLessThan(500);
  await page.locator('#main-content').waitFor({ state: 'attached', timeout: 15_000 });
  // Protected pages render their heading only after the session hydrates; wait
  // for it so a slow fetch cannot look like a missing or overflowing page.
  await page.locator('#main-content h1').first().waitFor({ state: 'visible', timeout: 15_000 });
  // Let the client fetch feed/profile data after hydration before scanning.
  await page.waitForTimeout(350);

  const state = await page.evaluate(() => ({
    htmlLang: document.documentElement.lang,
    viewport: window.innerWidth,
    scrollWidth: Math.max(
      document.documentElement.scrollWidth,
      document.body ? document.body.scrollWidth : 0
    ),
    title: document.title,
    text: document.body?.innerText ?? '',
    h1Count: document.querySelectorAll('h1').length,
    overflowing: Array.from(document.querySelectorAll('main *'))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.right > window.innerWidth + 1;
      })
      .slice(0, 12)
      .map((element) => ({
        tag: element.tagName,
        className: String(element.className).slice(0, 80),
        text: (element.textContent || '').trim().slice(0, 60),
        right: Math.round(element.getBoundingClientRect().right),
      })),
    smallTargets: Array.from(
      document.querySelectorAll('button, input:not([type="checkbox"]), select, textarea')
    )
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.visibility !== 'hidden' &&
          style.display !== 'none' &&
          element.getAttribute('aria-hidden') !== 'true'
        );
      })
      .map((element) => ({
        label:
          element.getAttribute('aria-label') ||
          element.textContent?.trim() ||
          element.getAttribute('placeholder') ||
          element.id ||
          element.tagName,
        height: Math.round(element.getBoundingClientRect().height * 10) / 10,
      }))
      .filter((target) => target.height < 43.5),
  }));

  const overflow = state.scrollWidth - state.viewport;
  if (overflow > 1) console.log(`OVERFLOW ${label} ${JSON.stringify(state.overflowing)}`);
  expect.soft(state.htmlLang, `${label} declares its language`).toBe(lang);
  expect.soft(state.title, `${label} has a document title`).not.toBe('');
  expect.soft(state.scrollWidth - state.viewport, `${label} has no horizontal overflow`).toBeLessThanOrEqual(1);
  expect.soft(state.h1Count, `${label} has exactly one h1`).toBe(1);
  expect.soft(state.text, `${label} has no broken value`).not.toMatch(/\b(undefined|NaN|\[object Object\])\b/);

  if (lang !== 'en') {
    for (const marker of ENGLISH_FALLBACKS) {
      expect.soft(state.text, `${label} does not show "${marker}"`).not.toContain(marker);
    }
  }

  if (width === 375) {
    expect
      .soft(state.smallTargets, `${label} has no tap target below 44px`)
      .toEqual([]);
  }

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect
    .soft(
      results.violations.map((violation) => ({
        rule: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
      })),
      `${label} has no axe violations`
    )
    .toEqual([]);

  console.log(`AUDIT ${label} overflow=${overflow} h1=${state.h1Count}`);
}

test.describe('responsive flow matrix', () => {
  test('guest pages in fa/sv/en at 375, 768, 1024 and 1440', async ({ page }) => {
    test.setTimeout(900_000);
    for (const { lang, prefix } of LOCALES) {
      for (const width of RESPONSIVE_WIDTHS) {
        for (const route of GUEST_ROUTES) {
          await auditPage(page, { lang, prefix, route, width, actor: 'guest' });
        }
      }
    }
  });

  test('member pages in fa/sv/en at 375, 768, 1024 and 1440', async ({ page, request }) => {
    test.setTimeout(600_000);
    const accounts: Account[] = [];
    try {
      const member = await register(request, 'Responsive member', { city: 'Stockholm' });
      accounts.push(member);
      await useSession(page, member);

      for (const { lang, prefix } of LOCALES) {
        for (const width of RESPONSIVE_WIDTHS) {
          for (const route of MEMBER_ROUTES) {
            await auditPage(page, { lang, prefix, route, width, actor: 'member' });
          }
        }
      }
    } finally {
      await deleteAccounts(request, accounts);
    }
  });
});
