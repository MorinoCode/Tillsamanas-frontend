import { describe, expect, it } from 'vitest';
import { GUIDE_SLUGS } from '@/lib/guides';
import {
  AUTH_ROUTES,
  LANGUAGES,
  PREFIXED_LOCALES,
  alternatesFor,
  appRouteMetadata,
  authHref,
  authMetadata,
  isAppRoute,
  isAuthRoute,
  isEventPagePath,
  isKnownScreenPath,
  isLanguage,
  isPrefixedLocale,
  landingAlternates,
  languageSwitchHref,
  localeFromPathname,
  localizedHref,
  pathWithoutLocale,
  sitemapEntries,
} from '../../lib/routes';

describe('locale helpers', () => {
  it('recognises supported languages and prefixed locales', () => {
    expect(LANGUAGES).toEqual(['fa', 'sv', 'en']);
    expect(PREFIXED_LOCALES).toEqual(['sv', 'en']);
    expect(isLanguage('fa')).toBe(true);
    expect(isLanguage('de')).toBe(false);
    expect(isPrefixedLocale('sv')).toBe(true);
    expect(isPrefixedLocale('en')).toBe(true);
    expect(isPrefixedLocale('fa')).toBe(false);
    expect(isPrefixedLocale(undefined)).toBe(false);
  });

  it('builds a localized href and preserves hashes', () => {
    expect(localizedHref('fa', '/events')).toBe('/events');
    expect(localizedHref('sv', '/events')).toBe('/sv/events');
    expect(localizedHref('en', '/events')).toBe('/en/events');
    expect(localizedHref('sv', '/#about')).toBe('/sv#about');
    expect(localizedHref('fa', '/')).toBe('/');
    expect(localizedHref('en', '')).toBe('/en');
  });

  it('reads the language from the first path segment', () => {
    expect(localeFromPathname('/sv/events')).toBe('sv');
    expect(localeFromPathname('/en')).toBe('en');
    expect(localeFromPathname('/events')).toBe('fa');
    expect(localeFromPathname('/')).toBe('fa');
    expect(localeFromPathname(null)).toBe('fa');
  });

  it('strips only a known locale prefix', () => {
    expect(pathWithoutLocale('/en/events')).toBe('/events');
    expect(pathWithoutLocale('/sv')).toBe('/');
    expect(pathWithoutLocale('/sv/')).toBe('/');
    expect(pathWithoutLocale('/events')).toBe('/events');
    expect(pathWithoutLocale('/de/events')).toBe('/de/events');
    expect(pathWithoutLocale('/')).toBe('/');
  });
});

describe('known screen and switcher', () => {
  it('knows app and auth screens', () => {
    expect(isKnownScreenPath('/')).toBe(true);
    expect(isKnownScreenPath('/events')).toBe(true);
    expect(isKnownScreenPath('/auth/login')).toBe(true);
    expect(isKnownScreenPath('/about')).toBe(true);
    expect(isKnownScreenPath('/contact')).toBe(true);
    expect(isKnownScreenPath('/account-deletion')).toBe(true);
    expect(isKnownScreenPath('/nope')).toBe(false);
    expect(isAppRoute('profile')).toBe(true);
    expect(isAppRoute('about')).toBe(true);
    expect(isAppRoute('contact')).toBe(true);
    expect(isAppRoute('account-deletion')).toBe(true);
    expect(isEventPagePath('/events/evt-1')).toBe(true);
    expect(isEventPagePath('/events')).toBe(false);
    expect(isEventPagePath('/events/evt-1/more')).toBe(false);
    expect(isEventPagePath('/about/evt-1')).toBe(false);
    expect(isAppRoute('login')).toBe(false);
    expect(isAuthRoute('email-change')).toBe(true);
    expect(isAuthRoute('signup')).toBe(false);
  });

  it('switches language on a real screen and falls back on a 404', () => {
    expect(languageSwitchHref('/en/events', 'sv')).toBe('/sv/events');
    expect(languageSwitchHref('/en/events/evt-1', 'sv')).toBe('/sv/events/evt-1');
    expect(languageSwitchHref('/sv/events/evt-1', 'fa')).toBe('/events/evt-1');
    expect(languageSwitchHref('/en/cities/goteborg', 'sv')).toBe('/sv/cities/goteborg');
    expect(languageSwitchHref('/cities/stockholm', 'en')).toBe('/en/cities/stockholm');
    expect(languageSwitchHref('/guides', 'en')).toBe('/en/guides');
    expect(languageSwitchHref('/en/guides/fika-planning', 'sv')).toBe('/sv/guides/fika-planning');
    expect(languageSwitchHref('/sv/guides/host-a-safe-meetup', 'fa')).toBe(
      '/guides/host-a-safe-meetup'
    );
    expect(languageSwitchHref('/en/about', 'sv')).toBe('/sv/about');
    expect(languageSwitchHref('/contact', 'en')).toBe('/en/contact');
    expect(languageSwitchHref('/en/account-deletion', 'sv')).toBe('/sv/account-deletion');
    expect(languageSwitchHref('/account-deletion', 'en')).toBe('/en/account-deletion');
    expect(languageSwitchHref('/en/cities/paris', 'sv')).toBe('/sv');
    expect(languageSwitchHref('/en/guides/paris', 'sv')).toBe('/sv');
    expect(languageSwitchHref('/sv/auth/login', 'en')).toBe('/en/auth/login');
    expect(languageSwitchHref('/en/nope', 'sv')).toBe('/sv');
    expect(languageSwitchHref('/en#about', 'fa')).toBe('/');
    expect(languageSwitchHref('/en/events', 'sv', '?redirect=%2Fsv%2Fnearby')).toBe(
      '/sv/events?redirect=%2Fsv%2Fnearby'
    );
    expect(languageSwitchHref('/en/events', 'sv', 'tab=archive')).toBe(
      '/sv/events?tab=archive'
    );
    expect(languageSwitchHref('/en/nope', 'sv', '?tab=archive')).toBe('/sv?tab=archive');
  });
});

describe('metadata', () => {
  it('emits one canonical and the full hreflang set', () => {
    expect(alternatesFor('/events', 'sv')).toEqual({
      canonical: '/sv/events',
      languages: {
        fa: '/events',
        sv: '/sv/events',
        en: '/en/events',
        'x-default': '/events',
      },
    });
  });

  it('marks member-only screens noindex but keeps alternates', () => {
    for (const route of ['nearby', 'invites', 'chat', 'profile'] as const) {
      const metadata = appRouteMetadata(route, 'en');
      expect(metadata.robots).toEqual({ index: false, follow: false });
      expect(metadata.alternates?.canonical).toBe(`/en/${route}`);
    }
  });

  it('keeps public screens indexable with absolute share images', () => {
    const metadata = appRouteMetadata('events', 'fa');
    expect(metadata.robots).toBeUndefined();
    expect(metadata.title).toContain('| Tillsamanas');
    expect(metadata.openGraph?.images).toEqual([
      {
        url: '/assets/images/og/tillsamanas-og-fa.jpg',
        width: 1200,
        height: 630,
        alt: 'تیل‌ساماناس — دورهمی و ایونت‌های ایرانیان سوئد',
      },
    ]);
    expect(metadata.openGraph?.url).toBe('/events');
    expect(metadata.alternates?.canonical).toBe('/events');
    // Subpages set their own large-image card instead of inheriting the
    // landing's summary card text.
    expect(metadata.twitter).toEqual({
      card: 'summary_large_image',
      title: metadata.title,
      description: metadata.description,
      images: metadata.openGraph?.images,
    });
  });

  it('uses the right Open Graph locale per language', () => {
    expect(appRouteMetadata('guidelines', 'fa').openGraph?.locale).toBe('fa_IR');
    expect(appRouteMetadata('guidelines', 'sv').openGraph?.locale).toBe('sv_SE');
    expect(appRouteMetadata('guidelines', 'en').openGraph?.locale).toBe('en_US');
  });

  it('gives every auth screen a noindex canonical in all languages', () => {
    for (const route of AUTH_ROUTES) {
      for (const lang of LANGUAGES) {
        const metadata = authMetadata(route, lang);
        expect(metadata.robots).toEqual({ index: false, follow: false });
        expect(metadata.alternates?.canonical).toBe(authHref(lang, route));
        expect(metadata.title).toContain('| Tillsamanas');
      }
    }
    expect(authHref('sv', 'login')).toBe('/sv/auth/login');
  });

  it('shares landing alternates across all languages', () => {
    expect(landingAlternates('en').languages).toEqual({
      fa: '/',
      sv: '/sv',
      en: '/en',
      'x-default': '/',
    });
  });
});

describe('sitemap', () => {
  it('lists public screens, trust pages, guides and city hubs in all three languages', () => {
    const entries = sitemapEntries();
    expect(entries).toHaveLength(81);
    expect(entries).toEqual(
      expect.arrayContaining([
        { path: '/', priority: 1 },
        { path: '/sv', priority: 1 },
        { path: '/en/events', priority: 0.8 },
        { path: '/about', priority: 0.5 },
        { path: '/contact', priority: 0.4 },
        { path: '/privacy', priority: 0.3 },
        { path: '/terms', priority: 0.3 },
        { path: '/sv/terms', priority: 0.3 },
        { path: '/en/terms', priority: 0.3 },
        { path: '/child-safety', priority: 0.3 },
        { path: '/sv/child-safety', priority: 0.3 },
        { path: '/en/child-safety', priority: 0.3 },
        { path: '/account-deletion', priority: 0.3 },
        { path: '/sv/account-deletion', priority: 0.3 },
        { path: '/en/account-deletion', priority: 0.3 },
        { path: '/sv/guidelines', priority: 0.3 },
        { path: '/guides', priority: 0.5 },
        { path: '/sv/guides', priority: 0.5 },
        { path: '/en/guides/fika-planning', priority: 0.5 },
        { path: '/cities/stockholm', priority: 0.6 },
        { path: '/sv/cities/goteborg', priority: 0.6 },
        { path: '/en/cities/malmo', priority: 0.6 },
        { path: '/sv/cities/uppsala', priority: 0.6 },
      ])
    );
    for (const lang of LANGUAGES) {
      const prefix = lang === 'fa' ? '' : `/${lang}`;
      expect(entries).toContainEqual({ path: `${prefix}/about`, priority: 0.5 });
      expect(entries).toContainEqual({ path: `${prefix}/contact`, priority: 0.4 });
      expect(entries).toContainEqual({ path: `${prefix}/account-deletion`, priority: 0.3 });
      expect(entries).toContainEqual({ path: `${prefix}/guides`, priority: 0.5 });
      for (const slug of GUIDE_SLUGS) {
        expect(entries).toContainEqual({ path: `${prefix}/guides/${slug}`, priority: 0.5 });
      }
    }
    expect(entries.map((entry) => entry.path)).toContain('/en/cities/stockholm');
    for (const privatePath of ['/nearby', '/my-events', '/invites', '/chat', '/profile', '/auth/login']) {
      expect(entries.map((entry) => entry.path)).not.toContain(privatePath);
    }
  });
});
