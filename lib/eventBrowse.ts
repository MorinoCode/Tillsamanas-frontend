import { cityHubForCity, type CityHubSlug } from './cities';
import type { GuideSlug } from './guides';
import type { Language } from './i18n';
import type { EventItem } from './types';

/**
 * Contextual browse links shared by the public events list and public event
 * pages: the four city hub pages and the editorial guides.
 *
 * The module stays free of page copy on purpose: the events list is a client
 * screen, and importing `lib/cityPages.ts` there would pull every city hub's
 * copy into its bundle. Tests compare `EVENT_CITY_LABELS` with
 * `CITY_HUB_COPY[slug][lang].cityLabel` so the short chip labels cannot drift
 * from the city pages.
 */

export interface EventBrowseLabels {
  citiesAria: string;
  citiesLead: string;
  guidesAria: string;
  guidesLead: string;
  allGuides: string;
  /** Heading of the city and guide block on an event page. */
  exploreTitle: string;
  relatedGuidesTitle: string;
}

export const EVENT_BROWSE_LABELS: Record<Language, EventBrowseLabels> = {
  fa: {
    citiesAria: 'صفحه‌های شهرها',
    citiesLead: 'راهنمای شهرها',
    guidesAria: 'راهنماهای دورهمی و زندگی در سوئد',
    guidesLead: 'راهنماها',
    allGuides: 'همهٔ راهنماها',
    exploreTitle: 'بیشتر در شهر و راهنماها',
    relatedGuidesTitle: 'راهنماهای مرتبط',
  },
  sv: {
    citiesAria: 'Stadssidor',
    citiesLead: 'Stadsguider',
    guidesAria: 'Guider för träffar och livet i Sverige',
    guidesLead: 'Guider',
    allGuides: 'Alla guider',
    exploreTitle: 'Mer i staden och guider',
    relatedGuidesTitle: 'Relaterade guider',
  },
  en: {
    citiesAria: 'City pages',
    citiesLead: 'City guides',
    guidesAria: 'Guides for meetups and life in Sweden',
    guidesLead: 'Guides',
    allGuides: 'All guides',
    exploreTitle: 'More in the city and guides',
    relatedGuidesTitle: 'Related guides',
  },
};

/** Short city chip labels, matching the city hub `cityLabel` values. */
export const EVENT_CITY_LABELS: Record<Language, Record<CityHubSlug, string>> = {
  fa: {
    stockholm: 'استکهلم',
    goteborg: 'یوتبوری',
    malmo: 'مالمو',
    uppsala: 'اوپسالا',
  },
  sv: {
    stockholm: 'Stockholm',
    goteborg: 'Göteborg',
    malmo: 'Malmö',
    uppsala: 'Uppsala',
  },
  en: {
    stockholm: 'Stockholm',
    goteborg: 'Göteborg',
    malmo: 'Malmö',
    uppsala: 'Uppsala',
  },
};

/** Short guide link labels for the events list and event pages. */
export const EVENT_GUIDE_LABELS: Record<Language, Record<GuideSlug, string>> = {
  fa: {
    'fika-planning': 'برنامه‌ریزی فیکا',
    'iranian-events-stockholm': 'ایونت‌های ایرانیان استکهلم',
    'iranian-events-goteborg': 'ایونت‌های ایرانیان یوتبوری',
    'iranian-events-malmo': 'ایونت‌های ایرانیان مالمو',
    'iranian-events-uppsala': 'ایونت‌های ایرانیان اوپسالا',
    'nowruz-events-sweden': 'ایونت‌های نوروز در سوئد',
    'yalda-events-sweden': 'ایونت‌های شب یلدا در سوئد',
    'ramadan-eid-events-sweden': 'ایونت‌های رمضان و عید فطر در سوئد',
    'iranian-concerts-culture-nights-sweden': 'کنسرت‌ها و شب‌های فرهنگی ایرانیان در سوئد',
    'student-life-sweden': 'زندگی دانشجویی در سوئد',
    'host-a-safe-meetup': 'میزبانی یک دورهمی امن',
    'iranian-events-sweden': 'ایونت‌های ایرانیان در سوئد',
    'meet-iranians-sweden': 'دیدن ایرانیان در سوئد',
  },
  sv: {
    'fika-planning': 'Fikaplanering',
    'iranian-events-stockholm': 'Iranska evenemang i Stockholm',
    'iranian-events-goteborg': 'Iranska evenemang i Göteborg',
    'iranian-events-malmo': 'Iranska evenemang i Malmö',
    'iranian-events-uppsala': 'Iranska evenemang i Uppsala',
    'nowruz-events-sweden': 'Nowruz-evenemang i Sverige',
    'yalda-events-sweden': 'Yalda-evenemang i Sverige',
    'ramadan-eid-events-sweden': 'Ramadan- och Eid-evenemang i Sverige',
    'iranian-concerts-culture-nights-sweden': 'Konserter och kulturkvällar för iranier i Sverige',
    'student-life-sweden': 'Studentliv i Sverige',
    'host-a-safe-meetup': 'Så ordnar du en trygg träff',
    'iranian-events-sweden': 'Iranska evenemang i Sverige',
    'meet-iranians-sweden': 'Träffa iranier i Sverige',
  },
  en: {
    'fika-planning': 'Fika planning',
    'iranian-events-stockholm': 'Iranian events in Stockholm',
    'iranian-events-goteborg': 'Iranian events in Gothenburg',
    'iranian-events-malmo': 'Iranian events in Malmö',
    'iranian-events-uppsala': 'Iranian events in Uppsala',
    'nowruz-events-sweden': 'Nowruz events in Sweden',
    'yalda-events-sweden': 'Yalda events in Sweden',
    'ramadan-eid-events-sweden': 'Ramadan and Eid events in Sweden',
    'iranian-concerts-culture-nights-sweden': 'Iranian concerts and culture nights in Sweden',
    'student-life-sweden': 'Student life in Sweden',
    'host-a-safe-meetup': 'How to host a safe meetup',
    'iranian-events-sweden': 'Iranian events in Sweden',
    'meet-iranians-sweden': 'Meet Iranians in Sweden',
  },
};

/** The city guide that matches each city hub with its own article. */
export const CITY_GUIDE: Record<CityHubSlug, GuideSlug> = {
  stockholm: 'iranian-events-stockholm',
  goteborg: 'iranian-events-goteborg',
  malmo: 'iranian-events-malmo',
  uppsala: 'iranian-events-uppsala',
};

/**
 * Public guides related to one event: the city guide for a city with a hub,
 * the fika guide for FIKA events, and the safe-meetup guide for every event.
 * Other cities keep only the universal guides.
 */
export function eventRelatedGuideSlugs(
  event: Pick<EventItem, 'city' | 'category'>
): GuideSlug[] {
  const slugs: GuideSlug[] = [];
  const hub = cityHubForCity(event.city);
  if (hub) slugs.push(CITY_GUIDE[hub.slug]);
  if (event.category === 'FIKA') slugs.push('fika-planning');
  if (event.category === 'CULTURE' || event.category === 'NIGHTLIFE') {
    slugs.push('iranian-concerts-culture-nights-sweden');
  }
  slugs.push('host-a-safe-meetup');
  return slugs;
}
