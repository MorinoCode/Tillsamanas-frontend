import type { Metadata } from 'next';
import { eventCardImage } from './eventCard';
import { eventLocalizedTitle } from './eventFacts';
import type { Language } from './i18n';
import { hasCustomEventImage } from './images';
import { isPublicEvent } from './internalApi';
import { alternatesFor, localizedHref } from './routes';
import { SITE_URL } from './siteConfig';
import { NOT_FOUND_METADATA, shareCards } from './siteMetadata';
import type { EventItem } from './types';

/**
 * Rules and URLs for the localized event detail pages.
 *
 * Every public event has one server-rendered page per language:
 * `/events/<id>` (fa), `/sv/events/<id>` and `/en/events/<id>`. The same module
 * decides which events may have a page, which may be listed in markup and
 * which URLs the list, the JSON-LD and the sitemap point at, so those surfaces
 * cannot disagree.
 */


/** Unprefixed path of one event page, shared by all three languages. */
export function eventPagePath(id: string): string {
  return `/events/${encodeURIComponent(id)}`;
}

export function eventPageHref(lang: Language, id: string): string {
  return localizedHref(lang, eventPagePath(id));
}

export function eventPageUrl(lang: Language, id: string): string {
  return new URL(eventPageHref(lang, id), SITE_URL).toString();
}

/**
 * Whether a public event gets its own indexable page. Demo rows and
 * invite-only events stay out of search, just like they stay out of the
 * ItemList markup.
 */
export function isPublicEventPage(event: EventItem): boolean {
  return isPublicEvent(event);
}

/** Breadcrumb labels shared by the visible trail and the BreadcrumbList JSON-LD. */
export const EVENT_CRUMB_LABELS: Record<Language, { home: string; events: string }> = {
  fa: { home: 'خانه', events: 'ایونت‌ها' },
  sv: { home: 'Hem', events: 'Evenemang' },
  en: { home: 'Home', events: 'Events' },
};

function hasUpcomingWindow(event: EventItem, now: number): boolean {
  if (!isPublicEventPage(event)) return false;
  if (!event.title.trim()) return false;
  if (!event.venue.trim() && !event.city.trim()) return false;

  // A usable end date wins; otherwise the event counts as ended at its start.
  const parsedEnd = event.endsAt ? Date.parse(event.endsAt) : Number.NaN;
  const endMs = Number.isFinite(parsedEnd) ? parsedEnd : Date.parse(event.startsAt);
  return Number.isFinite(endMs) && endMs > now;
}

/**
 * Whether an event may be listed as an upcoming public event in structured
 * data and the sitemap: public, not cancelled, titled, with a place, and not
 * yet over.
 */
export function isListedEvent(event: EventItem, now: number = Date.now()): boolean {
  return !event.cancelledAt && hasUpcomingWindow(event, now);
}

/**
 * Whether a cancelled public event has not yet passed its scheduled time, so
 * its detail page can publish `EventCancelled` structured data for crawlers.
 */
export function isCancelledUpcomingEvent(event: EventItem, now: number = Date.now()): boolean {
  return Boolean(event.cancelledAt) && hasUpcomingWindow(event, now);
}

/**
 * Upcoming public events related to one event page: same city or same
 * category, soonest first, excluding the event itself. Works for ended and
 * cancelled pages because the current event is excluded by id, not by status.
 */
export function relatedUpcomingEvents(
  event: Pick<EventItem, 'id' | 'city' | 'category'>,
  events: EventItem[],
  limit: number = 3,
  now: number = Date.now()
): EventItem[] {
  const city = event.city.trim().toLowerCase();
  return events
    .filter(
      (other) =>
        other.id !== event.id &&
        isListedEvent(other, now) &&
        ((city !== '' && other.city.trim().toLowerCase() === city) ||
          other.category === event.category)
    )
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, limit);
}

/** Metadata for an unknown, hidden or non-public event address: a dead end. */
export const EVENT_NOT_FOUND_METADATA: Metadata = NOT_FOUND_METADATA;

const FALLBACK_DESCRIPTION: Record<Language, (title: string, place: string) => string> = {
  fa: (title, place) =>
    `${title}${place ? ` — ${place}` : ''}؛ ایونت ایرانیان سوئد در تیل‌ساماناس.`,
  sv: (title, place) =>
    `${title}${place ? ` — ${place}` : ''}. Iranskt evenemang i Sverige på Tillsamanas.`,
  en: (title, place) =>
    `${title}${place ? ` — ${place}` : ''}. An Iranian community event in Sweden on Tillsamanas.`,
};

const MAX_DESCRIPTION = 160;

function metaDescription(event: EventItem, lang: Language, displayTitle: string): string {
  const clean = event.description.replace(/\s+/g, ' ').trim();
  const place = [event.venue.trim(), event.city.trim()].filter(Boolean).join(', ');
  const text = clean || FALLBACK_DESCRIPTION[lang](displayTitle, place);
  return text.length <= MAX_DESCRIPTION
    ? text
    : `${text.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…`;
}

function metaImage(event: EventItem, lang: Language, title: string) {
  // Host-supplied covers go out as-is: their dimensions are unknown at render
  // time. Events without a cover get the generated 1200×630 event card with
  // the title, date, city and brand.
  const src = event.imageUrl.trim();
  return hasCustomEventImage(src) ? { url: src, alt: title } : eventCardImage(event, lang);
}

/** Title, description, canonical, hreflang and social cards for one event page. */
export function eventPageMetadata(
  event: EventItem,
  lang: Language,
  now: number = Date.now()
): Metadata {
  const alternates = alternatesFor(eventPagePath(event.id), lang);
  const canonical = String(alternates.canonical);
  const displayTitle = eventLocalizedTitle(event, lang);
  const title = `${displayTitle} | Tillsamanas`;
  const description = metaDescription(event, lang, displayTitle);
  const image = metaImage(event, lang, displayTitle);
  const listed = isListedEvent(event, now);

  return {
    title,
    description,
    alternates,
    ...(!listed ? { robots: { index: false, follow: true } } : {}),
    ...shareCards(lang, canonical, title, description, image),
  };
}
