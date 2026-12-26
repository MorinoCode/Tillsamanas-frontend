import { cityHubBySlug, type CityHubSlug } from './cities';
import { eventLocalizedTitle, eventWhenLabel } from './eventFacts';
import { eventPageUrl, isListedEvent } from './eventPages';
import { categoryLabel, type Language } from './i18n';
import { formatLocation } from './location';
import { localizedHref } from './routes';
import { SITE_URL } from './siteConfig';
import { truncateAtWord } from './text';
import type { EventItem } from './types';

/**
 * Atom feeds of upcoming public events, one per page language:
 * `/feed.xml` (fa), `/sv/feed.xml` and `/en/feed.xml`, plus one city-filtered
 * feed per city hub: `/cities/<slug>/feed.xml`, `/sv/cities/<slug>/feed.xml`
 * and `/en/cities/<slug>/feed.xml`.
 *
 * Entries use the same eligibility rule as the event pages, sitemap and
 * structured data, and link to the localized event page. The feed carries
 * only public facts (localized title, when, place and public description).
 */
export interface EventFeedCopy {
  title: string;
  subtitle: string;
}

/** A city hub target for a city-filtered Atom feed. */
export interface EventFeedCity {
  slug: CityHubSlug;
  city: string;
  label: string;
}

export const EVENT_FEED_COPY: Record<Language, EventFeedCopy> = {
  fa: {
    title: 'ایونت‌های ایرانیان سوئد — تیل‌ساماناس',
    subtitle: 'ایونت‌های عمومی و پیش‌روی ایرانیان در سوئد، مستقیم از فیلد تیل‌ساماناس.',
  },
  sv: {
    title: 'Iranska evenemang i Sverige — Tillsamanas',
    subtitle: 'Kommande publika evenemang för iranier i Sverige, direkt från Tillsamanas flöde.',
  },
  en: {
    title: 'Iranian events in Sweden — Tillsamanas',
    subtitle: 'Upcoming public events for Iranians in Sweden, straight from the Tillsamanas feed.',
  },
};

function cityFeedCopy(lang: Language, city: string): EventFeedCopy {
  if (lang === 'fa') {
    return {
      title: `ایونت‌های ایرانیان ${city} — تیل‌ساماناس`,
      subtitle: `ایونت‌های عمومی و پیش‌روی ایرانیان در ${city}، مستقیم از فیلد تیل‌ساماناس.`,
    };
  }
  if (lang === 'sv') {
    return {
      title: `Iranska evenemang i ${city} — Tillsamanas`,
      subtitle: `Kommande publika evenemang för iranier i ${city}, direkt från Tillsamanas flöde.`,
    };
  }
  return {
    title: `Iranian events in ${city} — Tillsamanas`,
    subtitle: `Upcoming public events for Iranians in ${city}, straight from the Tillsamanas feed.`,
  };
}

export const MAX_FEED_EVENTS = 50;

/** Visible localized label for the national Atom feed link. */
export const EVENT_FEED_LINK_LABEL: Record<Language, string> = {
  fa: 'فید Atom ایونت‌ها',
  sv: 'Atom-flöde för evenemang',
  en: 'Events Atom feed',
};

/** Visible localized label for a city-filtered Atom feed link. */
export const CITY_FEED_LINK_LABEL: Record<Language, string> = {
  fa: 'فید Atom ایونت‌های این شهر',
  sv: 'Atom-flöde för stadens evenemang',
  en: 'City events Atom feed',
};

const MAX_FEED_SUMMARY = 280;

/** Root-relative path of one Atom feed, national or filtered to a city hub. */
export function eventFeedPath(lang: Language, citySlug?: CityHubSlug): string {
  return localizedHref(
    lang,
    citySlug ? `/cities/${citySlug}/feed.xml` : '/feed.xml'
  );
}

/** Absolute URL of one Atom feed, national or filtered to a city hub. */
export function eventFeedUrl(lang: Language, citySlug?: CityHubSlug): string {
  return new URL(eventFeedPath(lang, citySlug), SITE_URL).toString();
}

const FEED_PATH_PATTERN = /^\/(?:(sv|en)\/)?(?:cities\/([^/]+)\/)?feed\.xml$/;

/**
 * Whether a pathname is one of the public feed URLs. City feeds only pass for
 * one of the four city hub slugs, so `/cities/unknown/feed.xml` stays a 404.
 */
export function isEventFeedPath(pathname: string): boolean {
  const match = FEED_PATH_PATTERN.exec(pathname);
  if (!match) return false;
  const citySlug = match[2];
  return citySlug === undefined || cityHubBySlug(citySlug) !== undefined;
}

// XML 1.0 allows only #x9, #xA, #xD, #x20-#xD7FF, #xE000-#xFFFD and
// #x10000-#x10FFFF. U+FFFE/U+FFFF and lone surrogates break every reader.
const XML_ILLEGAL_CHARS = /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

function escapeXml(value: string): string {
  return value
    .replace(XML_ILLEGAL_CHARS, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function feedUpdated(events: EventItem[], now: number): string {
  const stamps = events
    .map((event) => (event.updatedAt ? Date.parse(event.updatedAt) : Number.NaN))
    .filter(Number.isFinite);
  return new Date(stamps.length > 0 ? Math.max(...stamps) : now).toISOString();
}

function entryUpdated(event: EventItem, now: number): string {
  const parsed = event.updatedAt ? Date.parse(event.updatedAt) : Number.NaN;
  return new Date(Number.isFinite(parsed) ? parsed : now).toISOString();
}

function entrySummary(event: EventItem, lang: Language): string {
  const whenWhere = `${eventWhenLabel(event, lang)} · ${formatLocation(
    event.venue,
    event.city,
    lang
  )}`;
  const description = truncateAtWord(event.description, MAX_FEED_SUMMARY);
  return description ? `${whenWhere}\n\n${description}` : whenWhere;
}

/** Build one Atom feed document from the public event rows. */
export function buildEventFeed(
  events: EventItem[],
  lang: Language,
  now: number = Date.now(),
  city?: EventFeedCity
): string {
  const targetCity = city?.city.trim().toLowerCase();
  const listed = events
    .filter((event) => isListedEvent(event, now))
    .filter(
      (event) =>
        targetCity === undefined || event.city.trim().toLowerCase() === targetCity
    )
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, MAX_FEED_EVENTS);
  const copy = city ? cityFeedCopy(lang, city.label) : EVENT_FEED_COPY[lang];
  const feedUrl = eventFeedUrl(lang, city?.slug);
  const alternateUrl = new URL(
    localizedHref(lang, city ? `/cities/${city.slug}` : '/events'),
    SITE_URL
  ).toString();

  const lines = [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang}">`,
    `  <id>${escapeXml(feedUrl)}</id>`,
    `  <title>${escapeXml(copy.title)}</title>`,
    `  <subtitle>${escapeXml(copy.subtitle)}</subtitle>`,
    `  <updated>${feedUpdated(listed, now)}</updated>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(feedUrl)}"/>`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(alternateUrl)}"/>`,
    '  <author>',
    '    <name>Tillsamanas</name>',
    '  </author>',
  ];

  for (const event of listed) {
    const url = eventPageUrl(lang, event.id);
    const eventCity = event.city.trim();
    const entry = [
      '  <entry>',
      `    <id>${escapeXml(url)}</id>`,
      `    <title>${escapeXml(eventLocalizedTitle(event, lang))}</title>`,
      `    <link rel="alternate" type="text/html" href="${escapeXml(url)}"/>`,
      `    <updated>${entryUpdated(event, now)}</updated>`,
      `    <category term="${escapeXml(event.category)}" label="${escapeXml(
        categoryLabel(event.category, lang)
      )}"/>`,
      ...(eventCity ? [`    <category term="${escapeXml(eventCity)}"/>`] : []),
      `    <summary>${escapeXml(entrySummary(event, lang))}</summary>`,
      '  </entry>',
    ];
    lines.push(...entry);
  }

  lines.push('</feed>');
  return `${lines.join('\n')}\n`;
}
