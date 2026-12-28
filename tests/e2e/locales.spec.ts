import { expect, test } from '@playwright/test';

/**
 * Every screen has one URL per language (Persian unprefixed, Swedish and
 * English prefixed) with a canonical and the full set of hreflang alternates.
 * A reload or a shared link therefore never falls back to the wrong language.
 */
const PAGES = [
  { path: '/', lang: 'fa', dir: 'rtl', canonical: '/' },
  { path: '/en', lang: 'en', dir: 'ltr', canonical: '/en' },
  { path: '/sv', lang: 'sv', dir: 'ltr', canonical: '/sv' },
  { path: '/events', lang: 'fa', dir: 'rtl', canonical: '/events' },
  { path: '/en/events', lang: 'en', dir: 'ltr', canonical: '/en/events' },
  { path: '/sv/events', lang: 'sv', dir: 'ltr', canonical: '/sv/events' },
  { path: '/en/privacy', lang: 'en', dir: 'ltr', canonical: '/en/privacy' },
  { path: '/account-deletion', lang: 'fa', dir: 'rtl', canonical: '/account-deletion' },
  { path: '/sv/account-deletion', lang: 'sv', dir: 'ltr', canonical: '/sv/account-deletion' },
  { path: '/en/account-deletion', lang: 'en', dir: 'ltr', canonical: '/en/account-deletion' },
  // The sign-in screens are localized too: a guest redirected from `/sv/invites`
  // must land on a Swedish address instead of a 404 or a Persian form.
  { path: '/auth/login', lang: 'fa', dir: 'rtl', canonical: '/auth/login' },
  { path: '/en/auth/login', lang: 'en', dir: 'ltr', canonical: '/en/auth/login' },
  { path: '/sv/auth/register', lang: 'sv', dir: 'ltr', canonical: '/sv/auth/register' },
  // Password recovery and email confirmation are localized screens too.
  { path: '/en/auth/forgot', lang: 'en', dir: 'ltr', canonical: '/en/auth/forgot' },
  { path: '/sv/auth/reset', lang: 'sv', dir: 'ltr', canonical: '/sv/auth/reset' },
  { path: '/auth/verify', lang: 'fa', dir: 'rtl', canonical: '/auth/verify' },
];

for (const page of PAGES) {
  test(`${page.path} is served in ${page.lang} with a canonical and alternates`, async ({
    page: browserPage,
    baseURL,
  }) => {
    const response = await browserPage.goto(page.path);
    expect(response?.status()).toBe(200);

    await expect(browserPage.locator('html')).toHaveAttribute('lang', page.lang);
    await expect(browserPage.locator('html')).toHaveAttribute('dir', page.dir);
    await expect(browserPage.locator('h1')).toHaveCount(1);

    // Next resolves `canonical: '/'` to the bare origin (no trailing slash).
    const expectedCanonical = `${baseURL}${page.canonical}`.replace(/\/$/, '');
    const canonical = browserPage.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute('href', expectedCanonical);

    for (const lang of ['fa', 'sv', 'en']) {
      await expect(
        browserPage.locator(`link[rel="alternate"][hreflang="${lang}"]`)
      ).toHaveCount(1);
    }
    await expect(
      browserPage.locator('link[rel="alternate"][hreflang="x-default"]')
    ).toHaveCount(1);
  });
}

/**
 * The document language must be right in the bytes the server sends, not after
 * hydration. This runs against the raw HTML (no JavaScript at all) so a
 * client-side patch of`<html>` can never make it pass.
 */
const RAW_PAGES: Array<{ path: string; lang: string; dir: string; status?: number }> = [
  { path: '/', lang: 'fa', dir: 'rtl' },
  { path: '/events', lang: 'fa', dir: 'rtl' },
  { path: '/nearby', lang: 'fa', dir: 'rtl' },
  { path: '/invites', lang: 'fa', dir: 'rtl' },
  { path: '/chat', lang: 'fa', dir: 'rtl' },
  { path: '/profile', lang: 'fa', dir: 'rtl' },
  { path: '/privacy', lang: 'fa', dir: 'rtl' },
  { path: '/account-deletion', lang: 'fa', dir: 'rtl' },
  { path: '/auth/login', lang: 'fa', dir: 'rtl' },
  { path: '/auth/register', lang: 'fa', dir: 'rtl' },

  { path: '/en', lang: 'en', dir: 'ltr' },
  { path: '/en/events', lang: 'en', dir: 'ltr' },
  { path: '/en/nearby', lang: 'en', dir: 'ltr' },
  { path: '/en/invites', lang: 'en', dir: 'ltr' },
  { path: '/en/chat', lang: 'en', dir: 'ltr' },
  { path: '/en/profile', lang: 'en', dir: 'ltr' },
  { path: '/en/privacy', lang: 'en', dir: 'ltr' },
  { path: '/en/account-deletion', lang: 'en', dir: 'ltr' },
  { path: '/en/auth/login', lang: 'en', dir: 'ltr' },
  { path: '/en/auth/register', lang: 'en', dir: 'ltr' },

  { path: '/sv', lang: 'sv', dir: 'ltr' },
  { path: '/sv/events', lang: 'sv', dir: 'ltr' },
  { path: '/sv/nearby', lang: 'sv', dir: 'ltr' },
  { path: '/sv/invites', lang: 'sv', dir: 'ltr' },
  { path: '/sv/chat', lang: 'sv', dir: 'ltr' },
  { path: '/sv/profile', lang: 'sv', dir: 'ltr' },
  { path: '/sv/privacy', lang: 'sv', dir: 'ltr' },
  { path: '/sv/account-deletion', lang: 'sv', dir: 'ltr' },
  { path: '/sv/auth/login', lang: 'sv', dir: 'ltr' },
  { path: '/sv/auth/register', lang: 'sv', dir: 'ltr' },

  // 404s keep the language of the address that produced them.
  { path: '/this-page-does-not-exist', lang: 'fa', dir: 'rtl', status: 404 },
  { path: '/de/events', lang: 'fa', dir: 'rtl', status: 404 },
  { path: '/en/not-a-screen', lang: 'en', dir: 'ltr', status: 404 },
  { path: '/sv/not-a-screen', lang: 'sv', dir: 'ltr', status: 404 },
];

test('the raw server HTML carries the right <html lang dir> for every language', async ({
  request,
}) => {
  for (const { path, lang, dir, status = 200 } of RAW_PAGES) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), `${path} status`).toBe(status);

    const html = await response.text();
    const htmlTag = html.match(/<html[^>]*>/i)?.[0] ?? '';

    expect(htmlTag, `${path} <html>`).toContain(`lang="${lang}"`);
    expect(htmlTag, `${path} <html>`).toContain(`dir="${dir}"`);
    // The language must not be patched by a script after the fact.
    expect(html, `${path} inline language patch`).not.toContain('documentElement.lang');
  }
});

test('the language switcher navigates to the same screen in another language', async ({
  page,
}) => {
  await page.goto('/events');
  await page.locator('header a[href="/en/events"]').click();
  await page.waitForURL('**/en/events');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  // And to a third language without losing the screen.
  await page.locator('header a[href="/sv/events"]').click();
  await page.waitForURL('**/sv/events');
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv');

  // Back to the unprefixed (Persian) URL of the same screen.
  await page.locator('header a[href="/events"]').first().click();
  await page.waitForURL('**/events');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa', { timeout: 10_000 });
});

test('unknown and unsupported prefixed routes 404 in the language of the URL', async ({
  page,
}) => {
  const cases = [
    { path: '/this-page-does-not-exist', heading: 'این صفحه در تقویم ما نیست' },
    { path: '/de/events', heading: 'این صفحه در تقویم ما نیست' },
    { path: '/en/not-a-screen', heading: 'This page is not on our calendar' },
    { path: '/sv/not-a-screen', heading: 'Den här sidan finns inte i vår kalender' },
  ];

  for (const { path, heading } of cases) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByText(heading)).toBeVisible();
  }
});

test('a signed-out guest keeps the language when sent to sign in', async ({ page }) => {
  await page.goto('/sv/invites');
  await page.waitForURL('**/sv/auth/login?redirect=*');

  await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Logga in');
  // And the form is really served, not a redirect loop.
  await expect(page.locator('#login-email')).toBeVisible();
});

test('sitemap and robots describe the same origin', async ({ request, baseURL }) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain(`${baseURL}/en/events`);
  expect(xml).toContain(`${baseURL}/sv/events`);
  // Member-only screens are not advertised for indexing.
  expect(xml).not.toContain('/en/chat');
  // Auth screens are noindex, so they are never advertised either.
  expect(xml).not.toContain('/auth/');
  // Every URL carries its hreflang cluster for non-HTML consumers.
  expect(xml).toContain('xhtml:link');
  expect(xml).toContain('hreflang="x-default"');

  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  const body = await robots.text();
  expect(body).toContain(`Sitemap: ${baseURL}/sitemap.xml`);
  expect(body).toContain('Allow: /');
  // noindex screens stay crawlable so Google can read their noindex tag;
  // blocking them here could leave them indexed without a snippet.
  expect(body).not.toContain('Disallow:');
});
