import type { MetadataRoute } from 'next';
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
  // Only pages with a real date carry `lastModified`: each guide article uses
  // its own updatedAt, the guides index uses the latest update across all
  // guides, and event pages use their row's `updatedAt`. Other static screens
  // stay without a date instead of claiming they changed on every fetch. The
  // hreflang alternates mirror the on-page link tags for non-HTML consumers.
  const screens: MetadataRoute.Sitemap = sitemapEntries().map(({ path, priority }) => {
    const lastModified = guideLastModified(path);
    return {
      url: path === '/' ? SITE_URL : new URL(path, SITE_URL).toString(),
      alternates: { languages: languageAlternates(path) },
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: priority > 0.5 ? ('daily' as const) : ('monthly' as const),
      priority,
    };
  });

  // Built per request from the live feed (the shared shell already renders on
  // demand), so an event added or cancelled shows up on the next fetch.
  const events = await getSitemapEvents();
  return [...screens, ...eventSitemapEntries(events)];
}
