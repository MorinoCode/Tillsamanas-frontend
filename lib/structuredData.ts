import { eventCardImage } from './eventCard';
import { EVENT_CRUMB_LABELS, eventPageUrl, isListedEvent } from './eventPages';
import type { Language } from './i18n';
import { hasCustomEventImage } from './images';
import { localizedHref } from './routes';
import { LEGAL_NAME, SAFETY_EMAIL, SITE_URL } from './siteConfig';
import type { EventItem } from './types';

/**
 * JSON-LD structured data for Tillsamanas.
 *
 * Three graphs are emitted:
 * - `siteGraph(lang)` on the three landing pages: the Organization behind the
 *   site and the WebSite itself, linked by `@id`. Search engines use this to
 *   connect every localized URL to one brand entity. It deliberately contains
 *   no SearchAction (the sitelinks search box is retired), no FAQPage (FAQ rich
 *   results are gone) and no LocalBusiness (there is no staffed public office).
 * - `eventsItemList(events, lang)` on the events list: an ItemList of the
 *   public events that are actually on the page, each pointing at its own
 *   detail page. Demo rows, cancelled events, invite-only events and events
 *   that already ended are left out, so the markup never promises an event a
 *   visitor cannot join.
 * - `eventPageGraph(event, lang)` on an event page: the shared Organization,
 *   the Event itself (only while it is still listable, i.e. upcoming and
 *   joinable) plus the BreadcrumbList for Home → Events → Event. Tillsamanas
 *   and fallback organizers point at the shared Organization `@id`.
 *
 * Every Event image is either the host's cover or the generated 1200×630
 * event card, so structured data matches the Open Graph and Twitter cards.
 */

interface SiteCopy {
  organization: string;
  website: string;
  eventsList: string;
}

const SITE_COPY: Record<Language, SiteCopy> = {
  fa: {
    organization:
      'پلتفرم جامعه و رویدادهای ایرانیان مقیم سوئد؛ آشنایی حضوری، دعوت به دورهمی و ایونت در سراسر سوئد.',
    website:
      'دورهمی‌ها و ایونت‌های ایرانیان سوئد — فیکا، شب شعر، کنسرت و آشنایی‌های واقعی در استکهلم، یوتبوری، مالمو و سراسر کشور.',
    eventsList: 'ایونت‌های ایرانیان سوئد',
  },
  sv: {
    organization:
      'Gemenskaps- och evenemangsplattform för iranier som bor i Sverige — riktiga träffar, fikor och inbjudningar i hela landet.',
    website:
      'Evenemang och gemenskap för iranier i Sverige — fika, poesikvällar, konserter och nya vänner i Stockholm, Göteborg, Malmö och resten av landet.',
    eventsList: 'Iranska evenemang i Sverige',
  },
  en: {
    organization:
      'Community and events platform for Iranians living in Sweden — real-life meetups, fika and invitations across the country.',
    website:
      'Events and community for Iranians in Sweden — fika, poetry nights, concerts and new friendships in Stockholm, Gothenburg, Malmö and beyond.',
    eventsList: 'Iranian events in Sweden',
  },
};

/** Schema.org language tag per page language, shared by every graph. */
export const SCHEMA_LANGUAGE: Record<Language, string> = { fa: 'fa', sv: 'sv-SE', en: 'en' };

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

/** Matches the first page of the events list (`PAGE_SIZE` in EventsTab). */
const MAX_LISTED_EVENTS = 50;

const EVENT_STATUS = 'https://schema.org/EventScheduled';
const ATTENDANCE_MODE = 'https://schema.org/OfflineEventAttendanceMode';
const IN_STOCK = 'https://schema.org/InStock';
const SOLD_OUT = 'https://schema.org/SoldOut';

/**
 * The single Organization node, reused with the same `@id` on the landing,
 * about and contact graphs so search engines connect every page to one brand
 * entity. Only facts that exist in the product belong here: the registered
 * name from the footer copyright and the published safety inbox. There is no
 * founder, founding date or social profile in the project, so those fields
 * stay out.
 */
export function organizationNode(lang: Language): Record<string, unknown> {
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: 'Tillsamanas',
    legalName: LEGAL_NAME,
    alternateName: ['تیل‌ساماناس', 'Tillsammans SE'],
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/assets/images/icons/icon-512.png`,
      width: 512,
      height: 512,
    },
    email: SAFETY_EMAIL,
    description: SITE_COPY[lang].organization,
  };
}

/** Organization + WebSite graph for one landing language. */
export function siteGraph(lang: Language): Record<string, unknown> {
  const copy = SITE_COPY[lang];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(lang),
      {
        '@type': 'WebSite',
        '@id': WEBSITE_ID,
        name: 'Tillsamanas',
        alternateName: 'تیل‌ساماناس',
        url: SITE_URL,
        inLanguage: SCHEMA_LANGUAGE[lang],
        description: copy.website,
        publisher: { '@id': ORGANIZATION_ID },
      },
    ],
  };
}

function absoluteAssetUrl(value: string): string {
  return /^https?:\/\//i.test(value) ? value : new URL(value, SITE_URL).toString();
}

const ORGANIZATION_HOST_NAMES = new Set([
  'tillsamanas',
  'تیل‌ساماناس',
  'تیل ساماناس',
  'tillsammans se',
]);

function eventOrganizer(
  hostName: string | undefined,
  organizationReference: boolean
): Record<string, unknown> {
  if (
    hostName &&
    !(organizationReference && ORGANIZATION_HOST_NAMES.has(hostName.toLowerCase()))
  ) {
    return { '@type': 'Person', name: hostName };
  }
  if (organizationReference) return { '@id': ORGANIZATION_ID };
  return { '@type': 'Organization', name: 'Tillsamanas', url: SITE_URL };
}

export function eventObject(
  event: EventItem,
  itemUrl: string,
  lang: Language,
  options: { organizationReference?: boolean } = {}
): Record<string, unknown> {
  const title = event.title.trim();
  const venue = event.venue.trim();
  const city = event.city.trim();
  const description = event.description.trim();
  const imageUrl = event.imageUrl.trim();
  const hostName = event.hostName?.trim();
  // An unparseable end date is left out instead of being published as-is.
  const endDate = event.endsAt && Number.isFinite(Date.parse(event.endsAt)) ? event.endsAt : null;

  const object: Record<string, unknown> = {
    '@type': 'Event',
    name: title,
    startDate: event.startsAt,
    eventStatus: EVENT_STATUS,
    eventAttendanceMode: ATTENDANCE_MODE,
    location: {
      '@type': 'Place',
      name: venue || city,
      address: {
        '@type': 'PostalAddress',
        addressLocality: city || venue,
        addressCountry: 'SE',
      },
    },
    organizer: eventOrganizer(hostName, options.organizationReference === true),
    url: itemUrl,
  };

  if (endDate) object.endDate = endDate;
  if (description) object.description = description;
  if (hasCustomEventImage(imageUrl)) {
    object.image = absoluteAssetUrl(imageUrl);
  } else {
    const card = eventCardImage(event, lang);
    object.image = {
      '@type': 'ImageObject',
      url: absoluteAssetUrl(card.url),
      width: card.width,
      height: card.height,
    };
  }
  if (Number.isFinite(event.priceSEK) && event.priceSEK >= 0) {
    const isSoldOut =
      event.spotsLeft != null &&
      Number.isFinite(event.attendeeCount) &&
      event.attendeeCount >= event.spotsLeft;
    object.offers = {
      '@type': 'Offer',
      price: event.priceSEK,
      priceCurrency: 'SEK',
      availability: isSoldOut ? SOLD_OUT : IN_STOCK,
      url: itemUrl,
    };
  }

  return object;
}

/**
 * ItemList of the public events that appear on the localized events page, or
 * `null` when nothing on the page is eligible (an empty list is not marked up).
 *
 * `now` is injectable so tests (and callers that already hold a timestamp) get
 * a deterministic answer. Each item links to the event's own localized page.
 */
export function eventsItemList(
  events: EventItem[],
  lang: Language,
  now: number = Date.now()
): Record<string, unknown> | null {
  const listed = events.filter((event) => isListedEvent(event, now)).slice(0, MAX_LISTED_EVENTS);
  if (listed.length === 0) return null;

  const pageUrl = new URL(localizedHref(lang, '/events'), SITE_URL).toString();

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: SITE_COPY[lang].eventsList,
    url: pageUrl,
    numberOfItems: listed.length,
    itemListElement: listed.map((event, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: eventObject(event, eventPageUrl(lang, event.id), lang),
    })),
  };
}

/**
 * JSON-LD for one event detail page: the Event (with `url` = this page) while
 * the event is still upcoming and joinable, plus the breadcrumb trail. A
 * cancelled or ended event keeps its 200 page and breadcrumb, but no Event
 * node, so search never offers a join action that is no longer possible.
 */
export function eventPageGraph(
  event: EventItem,
  lang: Language,
  now: number = Date.now()
): Record<string, unknown> {
  const url = eventPageUrl(lang, event.id);
  const crumbs = EVENT_CRUMB_LABELS[lang];
  const graph: Record<string, unknown>[] = [organizationNode(lang)];

  if (isListedEvent(event, now)) {
    graph.push(eventObject(event, url, lang, { organizationReference: true }));
  }

  graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: crumbs.home,
        item: new URL(localizedHref(lang, '/'), SITE_URL).toString(),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: crumbs.events,
        item: new URL(localizedHref(lang, '/events'), SITE_URL).toString(),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: event.title.trim(),
        item: url,
      },
    ],
  });

  return { '@context': 'https://schema.org', '@graph': graph };
}
