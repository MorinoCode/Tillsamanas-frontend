import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { API, type Account, deleteAccounts, register, useSession } from './support/accounts';
import { searchEventCard } from './support/events';
import { RESPONSIVE_WIDTHS } from './support/viewports';

/**
 * Empty, offline and rate-limited states must say what happened, stay in the
 * page language, and leave a way to recover. These tests block or empty the
 * real endpoints instead of trusting a happy-path screenshot.
 */
const COPY = {
  fa: {
    loginNetwork: 'اتصال به سرور برقرار نشد. اتصال اینترنت را بررسی کنید.',
    loginRate: 'تلاش‌های زیادی انجام شد. کمی بعد دوباره تلاش کنید.',
    forgotFailed: 'ارسال درخواست ناموفق بود. دوباره تلاش کنید.',
    forgotRate: 'درخواست‌های بازیابی زیادی فرستاده شد. کمی صبر کنید و سپس دوباره تلاش کنید.',
    resetRate: 'درخواست‌های زیادی فرستاده شد. کمی صبر کنید و سپس دوباره تلاش کنید.',
    noEvents: 'رویدادی با این مشخصات یافت نشد.',
    failedEvents: 'فهرست رویدادها در دسترس نیست. دوباره تلاش کنید.',
    refreshEvents: 'به‌روزرسانی رویدادها ناموفق بود. فهرست فعلی ممکن است قدیمی باشد.',
    noNearby: 'کسی در اطراف شما پیدا نشد.',
    noInvites: 'در حال حاضر دعوتی در این بخش ندارید.',
    noChats: 'هنوز گفت‌وگوی فعالی ندارید.',
    failedNearby: 'فهرست افراد نزدیک بارگذاری نشد.',
    failedInvites: 'دعوت‌نامه‌ها بارگذاری نشدند.',
    failedChats: 'گفت‌وگوها بارگذاری نشدند.',
    retry: 'تلاش دوباره',
    refresh: 'تازه‌سازی',
    noBio: 'توضیحی نوشته نشده است.',
    offline: 'اتصال قطع شده است',
    rate: 'درخواست‌های زیادی فرستاده شد',
    stale: 'اتصال دوباره برقرار شد',
  },
  sv: {
    loginNetwork: 'Kunde inte nå servern. Kontrollera din anslutning.',
    loginRate: 'För många försök. Försök igen om en stund.',
    forgotFailed: 'Det gick inte att skicka begäran. Försök igen.',
    forgotRate: 'För många återställningsförfrågningar. Vänta en stund och försök igen.',
    resetRate: 'För många förfrågningar. Vänta en stund och försök igen.',
    noEvents: 'Inga evenemang matchade.',
    failedEvents: 'Evenemangen kan inte laddas just nu. Försök igen.',
    refreshEvents: 'Det gick inte att uppdatera evenemangen. Listan kan vara inaktuell.',
    noNearby: 'Ingen i närheten just nu.',
    noInvites: 'Inga inbjudningar i den här fliken än.',
    noChats: 'Inga samtal än.',
    failedNearby: 'Kunde inte läsa in personer i närheten.',
    failedInvites: 'Kunde inte läsa in inbjudningarna.',
    failedChats: 'Kunde inte läsa in samtalen.',
    retry: 'Försök igen',
    refresh: 'Uppdatera',
    noBio: 'Ingen beskrivning har lagts till än.',
    offline: 'Anslutningen är bruten',
    rate: 'För många förfrågningar',
    stale: 'Anslutningen är tillbaka',
  },
  en: {
    loginNetwork: 'Could not reach the server. Check your connection and try again.',
    loginRate: 'Too many attempts. Try again in a moment.',
    forgotFailed: 'Could not send the request. Please try again.',
    forgotRate: 'Too many reset requests. Wait a moment, then try again.',
    resetRate: 'Too many requests. Wait a moment, then try again.',
    noEvents: 'No events match this search.',
    failedEvents: 'Events cannot be loaded right now. Please try again.',
    refreshEvents: 'Could not refresh events. This list may be out of date.',
    noNearby: 'Nobody nearby right now.',
    noInvites: 'No invites in this section yet.',
    noChats: 'No conversations yet.',
    failedNearby: 'Could not load people nearby.',
    failedInvites: 'Could not load your invites.',
    failedChats: 'Could not load your conversations.',
    retry: 'Try again',
    refresh: 'Refresh',
    noBio: 'No bio added yet.',
    offline: 'You are offline',
    rate: 'Too many requests',
    stale: 'You are back online',
  },
} as const;

const LOCALES = [
  { lang: 'fa', prefix: '' },
  { lang: 'sv', prefix: '/sv' },
  { lang: 'en', prefix: '/en' },
] as const;

async function expectRecoverableAlert(page: Page, message: string): Promise<void> {
  await expect(page.locator('main [role="alert"]')).toContainText(message);
  const submit = page.locator('form button[type="submit"]');
  await expect(submit).toBeEnabled();
}

const NEARBY_ROUTE = /\/api\/v1\/users\/nearby(?:\?.*)?$/;
const INVITES_ROUTE = /\/api\/v1\/invites(?:\?.*)?$/;
const CONVERSATIONS_ROUTE = /\/api\/v1\/chat\/conversations(?:\?.*)?$/;

function nearbyBody(name: string) {
  return {
    success: true,
    locationUnknown: false,
    data: [
      {
        id: `nearby-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name,
        isVerified: false,
        age: 30,
        photos: [],
        languages: ['en'],
        interests: [],
        bio: '[PW] connection fixture',
        city: 'Stockholm',
        distanceKm: 2.4,
      },
    ],
  };
}

async function expectNoticeLayout(page: Page, copy: { offline: string; rate: string }) {
  const state = await page.evaluate(() => {
    const notice = document.querySelector('[data-testid="connection-notice"]');
    const button = notice?.querySelector('button');
    return {
      overflow: Math.max(
        document.documentElement.scrollWidth,
        document.body ? document.body.scrollWidth : 0
      ) - window.innerWidth,
      buttonHeight: button ? Math.round(button.getBoundingClientRect().height) : 0,
    };
  });
  expect(state.overflow, `${copy.rate} notice has no horizontal overflow`).toBeLessThanOrEqual(1);
  expect(state.buttonHeight, `${copy.rate} notice retry is at least 44px`).toBeGreaterThanOrEqual(44);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    results.violations.map((violation) => ({
      rule: violation.id,
      nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
    })),
    `${copy.rate} notice has no axe violations`
  ).toEqual([]);
}

test.describe('state copy and recovery', () => {
  test('login network and rate-limit failures stay localized and recoverable', async ({ page }) => {
    for (const { lang, prefix } of LOCALES) {
      const copy = COPY[lang];
      await page.goto(`${prefix}/auth/login`);

      await page.route('**/api/v1/auth/login', (route) => route.abort('failed'), { times: 1 });
      await page.locator('#login-email').fill('flow@example.test');
      await page.locator('#login-password').fill('Wrong-pass1!');
      await page.locator('form button[type="submit"]').click();
      await expectRecoverableAlert(page, copy.loginNetwork);
      await expect(page.locator('#login-email')).toHaveValue('flow@example.test');

      await page.route('**/api/v1/auth/login', (route) =>
        route.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Too many attempts' }),
        })
      );
      await page.locator('form button[type="submit"]').click();
      await expectRecoverableAlert(page, copy.loginRate);
      await page.unroute('**/api/v1/auth/login');
    }
  });

  test('forgot-password failure keeps the form usable', async ({ page }) => {
    for (const { lang, prefix } of LOCALES) {
      const copy = COPY[lang];
      await page.goto(`${prefix}/auth/forgot`);
      await page.route('**/api/v1/auth/forgot-password', (route) => route.abort('failed'));

      await page.locator('input[name="email"], input[type="email"]').first().fill('flow@example.test');
      await page.locator('form button[type="submit"]').click();
      await expectRecoverableAlert(page, copy.forgotFailed);
      await page.unroute('**/api/v1/auth/forgot-password');
    }
  });

  test('forgot and reset 429s show dedicated wait copy in every locale', async ({ page }) => {
    for (const { lang, prefix } of LOCALES) {
      const copy = COPY[lang];
      await page.goto(`${prefix}/auth/forgot`);
      await page.route('**/api/v1/auth/forgot-password', (route) =>
        route.fulfill({
          status: 429,
          contentType: 'application/json',
          headers: { 'retry-after': '60' },
          body: JSON.stringify({ success: false, message: 'Too many requests' }),
        })
      );
      await page.locator('input[name="email"], input[type="email"]').first().fill('flow@example.test');
      await page.locator('form button[type="submit"]').click();
      await expectRecoverableAlert(page, copy.forgotRate);
      await page.unroute('**/api/v1/auth/forgot-password');

      await page.goto(`${prefix}/auth/reset?token=rate-limited`);
      await page.route('**/api/v1/auth/reset-password', (route) =>
        route.fulfill({
          status: 429,
          contentType: 'application/json',
          headers: { 'retry-after': '60' },
          body: JSON.stringify({ success: false, message: 'Too many requests' }),
        })
      );
      await page.locator('input[type="password"]').nth(0).fill('rate-limit-pass9!');
      await page.locator('input[type="password"]').nth(1).fill('rate-limit-pass9!');
      await page.getByRole('button', { name: /Save new password|Spara nytt lösenord|ذخیرهٔ رمز تازه/ }).click();
      await expectRecoverableAlert(page, copy.resetRate);
      await page.unroute('**/api/v1/auth/reset-password');
    }
  });

  test('empty event search uses the page language', async ({ page }) => {
    for (const { lang, prefix } of LOCALES) {
      await page.goto(`${prefix}/events`);
      await page.getByRole('searchbox').fill(`no-match-${Date.now()}`);
      await expect(page.getByText(COPY[lang].noEvents)).toBeVisible();
    }
  });

  test('a failed events refresh is announced and recovers in every locale', async ({ page }) => {
    for (const { lang, prefix } of LOCALES) {
      const copy = COPY[lang];
      let failing = true;
      let attempts = 0;
      await page.route('**/api/v1/events**', async (route) => {
        if (route.request().method() !== 'GET') return route.fallback();
        attempts += 1;
        if (failing) {
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ success: false, message: 'Server error' }),
          });
          return;
        }
        await route.continue();
      });

      await page.goto(`${prefix}/events`);
      // The unfiltered landing feed is server-rendered and does not refetch, so
      // use a search to exercise the browser refresh path while rows are shown.
      await page.getByRole('searchbox').fill('refresh-failure');
      const alert = page.locator('main [role="alert"]');
      await expect(alert).toContainText(copy.refreshEvents);
      await expect(alert).not.toContainText(copy.noEvents);
      // A failed refresh keeps the rows the member already had.
      await expect(page.locator('main h3').first()).toBeVisible();

      failing = false;
      await alert.getByRole('button', { name: copy.retry }).click();
      await expect(alert).toHaveCount(0);
      expect(attempts, `${lang} events retry reaches the API`).toBeGreaterThanOrEqual(2);
      await page.unroute('**/api/v1/events**');
    }
  });

  test('member empty lists are localized and offer a refresh', async ({ page, request }) => {
    test.setTimeout(180_000);
    const accounts: Account[] = [];
    try {
      const member = await register(request, 'State copy member', { city: 'Stockholm' });
      accounts.push(member);
      await useSession(page, member);

      for (const { lang, prefix } of LOCALES) {
        const copy = COPY[lang];

        await page.route(NEARBY_ROUTE, (route) =>
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, data: [] }),
          })
        );
        await page.goto(`${prefix}/nearby`);
        await expect(page.getByText(copy.noNearby)).toBeVisible();
        const nearbyRefresh = page.getByRole('button', { name: copy.refresh });
        await nearbyRefresh.click();
        await expect(nearbyRefresh).toBeEnabled();

        await page.route(INVITES_ROUTE, (route) =>
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, data: [] }),
          })
        );
        await page.goto(`${prefix}/invites`);
        await expect(page.getByText(copy.noInvites)).toBeVisible();
        const refresh = page.getByRole('button', { name: copy.refresh });
        await refresh.click();
        await expect(refresh).toBeEnabled();

        await page.route(CONVERSATIONS_ROUTE, (route) =>
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, data: [] }),
          })
        );
        await page.goto(`${prefix}/chat`);
        await expect(page.getByText(copy.noChats)).toBeVisible();
        await expect(page.getByRole('button', { name: copy.refresh })).toBeEnabled();

        await page.goto(`${prefix}/profile`);
      await expect(page.getByText(copy.noBio)).toBeVisible();

      await page.unroute(NEARBY_ROUTE);
      await page.unroute(INVITES_ROUTE);
      await page.unroute(CONVERSATIONS_ROUTE);
    }
  } finally {
    await deleteAccounts(request, accounts);
  }
  });

  test('failed member lists say so and retry the real endpoint', async ({ page, request }) => {
    test.setTimeout(180_000);
    const accounts: Account[] = [];
    try {
      const member = await register(request, 'State failure member', { city: 'Stockholm' });
      accounts.push(member);
      await useSession(page, member);

      for (const { lang, prefix } of LOCALES) {
        const copy = COPY[lang];
        const lists = [
          {
            path: '/nearby',
            route: NEARBY_ROUTE,
            failed: copy.failedNearby,
            empty: copy.noNearby,
            body: [],
          },
          {
            path: '/invites',
            route: INVITES_ROUTE,
            failed: copy.failedInvites,
            empty: copy.noInvites,
            body: [],
          },
          {
            path: '/chat',
            route: CONVERSATIONS_ROUTE,
            failed: copy.failedChats,
            empty: copy.noChats,
            body: [],
          },
        ] as const;

        for (const list of lists) {
          let attempts = 0;
          let failing = true;
          await page.route(list.route, async (route) => {
            attempts += 1;
            if (failing) {
              await route.abort('failed');
              return;
            }
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({ success: true, data: list.body }),
            });
          });

          await page.goto(`${prefix}${list.path}`);
          const alert = page.locator('main [role="alert"]');
          await expect(alert).toContainText(list.failed);
          // Every request fails until the retry click, so a late background
          // refresh cannot clear the error and hide the recovery control.
          failing = false;
          await page.getByRole('button', { name: copy.retry }).click();
          await expect(page.getByText(list.empty)).toBeVisible();
          expect(attempts, `${list.path} retry reaches the API`).toBeGreaterThanOrEqual(2);
          await page.unroute(list.route);
        }
      }
    } finally {
      await deleteAccounts(request, accounts);
    }
  });

  test('a successful member page detects a dropped connection and refetches fresh data on reconnect', async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(120_000);
    const accounts: Account[] = [];
    try {
      const member = await register(request, 'Offline recovery member', { city: 'Stockholm' });
      accounts.push(member);
      await useSession(page, member);

      let mode: 'stale' | 'fresh' = 'stale';
      let requests = 0;
      await page.route(NEARBY_ROUTE, (route) => {
        requests += 1;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(
            nearbyBody(mode === 'stale' ? 'Stale nearby member' : 'Fresh nearby member')
          ),
        });
      });

      await page.goto('/en/nearby');
      await expect(page.getByText('Stale nearby member')).toBeVisible({ timeout: 15_000 });

      await context.setOffline(true);
      // Chromium's offline emulation blocks the network but does not always
      // emit the browser event in this harness; dispatch the same event the
      // browser fires so the assertion covers the real listener path.
      await page.evaluate(() => window.dispatchEvent(new Event('offline')));
      const notice = page.getByTestId('connection-notice');
      await expect(notice).toBeVisible();
      await expect(notice).toContainText(COPY.en.offline);
      await expect(notice).toContainText('may be out of date');
      const retry = notice.getByRole('button', { name: COPY.en.retry });
      await expect(retry).toBeVisible();

      await context.setOffline(false);
      await expect(notice).toContainText(COPY.en.stale);
      await expect(retry).toBeVisible();
      mode = 'fresh';
      await retry.click();
      await expect(page.getByText('Fresh nearby member')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Stale nearby member')).toHaveCount(0);
      await expect(notice).toHaveCount(0);
      expect(requests, 'the recovery action reached the API again').toBeGreaterThanOrEqual(2);
    } finally {
      await context.setOffline(false);
      await deleteAccounts(request, accounts);
    }
  });

  test('a 429 list page shows localized wait copy and recovers after the retry', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const accounts: Account[] = [];
    try {
      const member = await register(request, 'Rate limit member', { city: 'Stockholm' });
      accounts.push(member);
      await useSession(page, member);

      let limited = true;
      await page.route(NEARBY_ROUTE, (route) => {
        if (limited) {
          return route.fulfill({
            status: 429,
            contentType: 'application/json',
            headers: { 'retry-after': '60' },
            body: JSON.stringify({ success: false, message: 'Too many requests' }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(nearbyBody('Recovered nearby member')),
        });
      });

      for (const { lang, prefix } of LOCALES) {
        const copy = COPY[lang];
        limited = true;
        await page.goto(`${prefix}/nearby`);
        const notice = page.getByTestId('connection-notice');
        await expect(notice).toBeVisible({ timeout: 15_000 });
        await expect(notice).toContainText(copy.rate);
        await expect(notice).toContainText(
          lang === 'fa' ? 'کمی صبر کنید' : lang === 'sv' ? 'Vänta en stund' : 'Wait a moment'
        );
        await expect(notice).not.toContainText(copy.failedNearby);
        // The page body must not claim a connection problem for a 429; the
        // wait copy above is the only explanation of the refusal.
        await expect(page.locator('main [role="alert"]')).not.toContainText(
          lang === 'fa' ? 'اتصال' : lang === 'sv' ? 'anslutningen' : 'connection'
        );

        limited = false;
        await notice.getByRole('button', { name: copy.retry }).click();
        await expect(page.getByText('Recovered nearby member')).toBeVisible({ timeout: 15_000 });
        await expect(notice).toHaveCount(0);
      }
      await page.unroute(NEARBY_ROUTE);
    } finally {
      await deleteAccounts(request, accounts);
    }
  });

  test('event detail and profile edit keep the notice inside their dialogs', async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(180_000);
    const accounts: Account[] = [];
    try {
      const member = await register(request, 'Dialog notice member', { city: 'Stockholm' });
      accounts.push(member);
      await useSession(page, member);

      const feed = await request.get(`${API}/events?limit=10`);
      const rows = (await feed.json()).data as Array<{ title: string; cancelledAt?: string | null }>;
      const sample = rows.find((row) => !row.cancelledAt);
      expect(sample, 'the seed has one event to open').toBeTruthy();

      await page.goto('/en/events');
      await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
        timeout: 15_000,
      });
      const card = await searchEventCard(page, sample!.title);
      await card.click();
      const eventDialog = page.getByRole('dialog');
      await expect(eventDialog).toBeVisible();

      await context.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event('offline')));
      await expect(eventDialog.getByTestId('connection-notice')).toContainText(COPY.en.offline);
      await expect(
        eventDialog.getByTestId('connection-notice').getByRole('button', { name: COPY.en.retry })
      ).toBeVisible();
      await eventDialog.getByRole('button', { name: 'Close', exact: true }).click();

      await context.setOffline(false);
      await page.goto('/en/profile');
      await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
        timeout: 15_000,
      });
      await context.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event('offline')));
      await page.getByRole('button', { name: 'Edit profile', exact: true }).click();
      const profileDialog = page.getByRole('dialog');
      await expect(profileDialog.getByTestId('connection-notice')).toContainText(COPY.en.offline);
      await expect(
        profileDialog.getByTestId('connection-notice').getByRole('button', { name: COPY.en.retry })
      ).toBeVisible();
    } finally {
      await context.setOffline(false);
      await deleteAccounts(request, accounts);
    }
  });

  test('offline and rate notices stay accessible at 375, 768, 1024 and 1440 in fa/sv/en', async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(360_000);
    const accounts: Account[] = [];
    try {
      const member = await register(request, 'Notice layout member', { city: 'Stockholm' });
      accounts.push(member);
      await useSession(page, member);

      let limited = false;
      await page.route(NEARBY_ROUTE, (route) => {
        if (limited) {
          return route.fulfill({
            status: 429,
            contentType: 'application/json',
            headers: { 'retry-after': '60' },
            body: JSON.stringify({ success: false, message: 'Too many requests' }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(nearbyBody('Layout nearby member')),
        });
      });

      for (const { lang, prefix } of LOCALES) {
        const copy = COPY[lang];
        for (const width of RESPONSIVE_WIDTHS) {
          await context.setOffline(false);
          limited = false;
          await page.setViewportSize({ width, height: 900 });
          await page.goto(`${prefix}/nearby`);
          await expect(page.getByText('Layout nearby member')).toBeVisible({ timeout: 15_000 });

          await context.setOffline(true);
          await page.evaluate(() => window.dispatchEvent(new Event('offline')));
          const notice = page.getByTestId('connection-notice');
          await expect(notice).toBeVisible();
          await expect(notice).toContainText(copy.offline);
          await expectNoticeLayout(page, copy);

          await context.setOffline(false);
          await expect(notice).toContainText(copy.stale);
          await expect(notice.getByRole('button', { name: copy.retry })).toBeVisible();
          await expectNoticeLayout(page, copy);
          limited = true;
          await notice.getByRole('button', { name: copy.retry }).click();
          await expect(notice).toContainText(copy.rate);
          await expectNoticeLayout(page, copy);
        }
      }
      await page.unroute(NEARBY_ROUTE);
    } finally {
      await context.setOffline(false);
      await deleteAccounts(request, accounts);
    }
  });
});
