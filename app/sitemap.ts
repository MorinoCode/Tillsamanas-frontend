import type { MetadataRoute } from 'next';
import { cityHubBySlug } from '@/lib/cities';
import { eventPageUrl, isListedEvent } from '@/lib/eventPages';
import { GUIDES_INDEX_UPDATED_AT, guideDates } from '@/lib/guideCopy';
import { isGuidePath, type GuideSlug } from '@/lib/guides';
import type { Language } from '@/lib/i18n';
import { LANGUAGES } from '@/lib/routes';
import { alternatesFor, localeFromPathname, pathWithoutLocale, sitemapEntries } from '@/lib/routes';
import { getSitemapEvents } from '@/lib/serverApi';
import { SITE_URL } from '@/lib/siteConfig';
import type { EventItem } from '@/lib/types';

/** Real last-update date for a guides index or article path, or null for other pages. */
export function guideLastModified(path: string): Date | null {
  const unprefixed = pathWithoutLocale(path);
  if (unprefixed === '/guides') return new Date(GUIDES_INDEX_UPDATED_AT);
  if (!isGuidePath(unprefixed)) return null;
  const slug = unprefixed.slice('/guides/'.length) as GuideSlug;
  return new Date(guideDates(slug).updatedAt);
}

/** Real last-update date for `/events` and `/cities/<slug>` derived from listed events. */
export function eventFeedLastModified(
  path: string,
  events: EventItem[],
  now: number = Date.now()
): Date | null {
  const unprefixed = pathWithoutLocale(path);
  let targetCity: string | null = null;
  if (unprefixed === '/events') {
    targetCity = null;
  } else if (unprefixed.startsWith('/cities/')) {
    const hub = cityHubBySlug(unprefixed.slice('/cities/'.length));
    if (!hub) return null;
    targetCity = hub.city.toLowerCase();
  } else {
    return null;
  }

  let latestMs = Number.NEGATIVE_INFINITY;
  for (const event of events) {
    if (!isListedEvent(event, now)) continue;
    if (targetCity && event.city.trim().toLowerCase() !== targetCity) continue;
    const parsed = event.updatedAt ? Date.parse(event.updatedAt) : Number.NaN;
    if (Number.isFinite(parsed) && parsed > latestMs) {
      latestMs = parsed;
    }
  }
  return Number.isFinite(latestMs) ? new Date(latestMs) : null;
}

/** Absolute hreflang cluster (fa, sv, en, x-default) for one localized path. */
function languageAlternates(path: string): Record<string, string> {
  const languages = alternatesFor(
    pathWithoutLocale(path),
    localeFromPathname(path)
  ).languages as Record<string, string>;

  return Object.fromEntries(
    Object.entries(languages).map(([code, href]) => [
      code,
      // The root is emitted without a trailing slash so sitemap alternates
      // match the canonical, hreflang and og:url tags on the page exactly.
      href === '/' ? SITE_URL : new URL(href, SITE_URL).toString(),
    ])
  );
}

/** Absolute hreflang cluster for one event page, across all three languages. */
function eventAlternates(id: string): Record<string, string> {
  const fa = eventPageUrl('fa', id);
  return {
    fa,
    sv: eventPageUrl('sv', id),
    en: eventPageUrl('en', id),
    'x-default': fa,
  };
}

/**
 * Localized sitemap rows for the upcoming public events. The rules match the
 * Event ItemList: no demo rows, cancelled events, invite-only events or events
 * that already ended. `lastModified` comes from the event's own `updatedAt`;
 * a missing or unparseable value is left out rather than invented.
 */
export function eventSitemapEntries(
  events: EventItem[],
  now: number = Date.now()
): MetadataRoute.Sitemap {
  return events
    .filter((event) => isListedEvent(event, now))
    .flatMap((event) => {
      const parsed = event.updatedAt ? Date.parse(event.updatedAt) : Number.NaN;
      const lastModified = Number.isFinite(parsed) ? new Date(parsed) : undefined;
      const languages = eventAlternates(event.id);

      return LANGUAGES.map((lang: Language) => ({
        url: eventPageUrl(lang, event.id),
        alternates: { languages },
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      }));
    });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Built per request/ISR window from the live feed so newly published or
  // cancelled events also refresh `lastModified` on `/events` and city hubs.
  const events = await getSitemapEvents();

  // Only pages with a real date carry `lastModified`: guide articles use their
  // own updatedAt, `/events` and city hubs use the newest listed event's
  // `updatedAt` (when present), and event pages use their own `updatedAt`.
  const screens: MetadataRoute.Sitemap = sitemapEntries().map(({ path, priority }) => {
    const lastModified = guideLastModified(path) ?? eventFeedLastModified(path, events);
    return {
      url: path === '/' ? SITE_URL : new URL(path, SITE_URL).toString(),
      alternates: { languages: languageAlternates(path) },
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: priority > 0.5 ? ('daily' as const) : ('monthly' as const),
      priority,
    };
  });

  return [...screens, ...eventSitemapEntries(events)];
}
