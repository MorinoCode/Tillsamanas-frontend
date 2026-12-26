import { CITY_HUBS, cityHubPath, type CityHubSlug } from './cities';
import { eventsFilterPath } from './eventFilters';
import type { GuideSlug } from './guides';
import type { Language } from './i18n';

/**
 * Inline links inside guide text.
 *
 * Each entry matches the first occurrence of a phrase in the article and turns
 * it into a real anchor. The copy stays plain text, so translations and word
 * counts stay easy to check; phrases must exist in that language's copy, which
 * the guide tests enforce.
 */
export interface GuideInlineLink {
  phrase: string;
  href: string;
}

export type GuideParagraphSegment = string | { href: string; label: string };

const CITY_NAMES: Record<Language, Record<CityHubSlug, string>> = {
  en: { stockholm: 'Stockholm', goteborg: 'Gothenburg', malmo: 'Malmö', uppsala: 'Uppsala' },
  sv: { stockholm: 'Stockholm', goteborg: 'Göteborg', malmo: 'Malmö', uppsala: 'Uppsala' },
  fa: { stockholm: 'استکهلم', goteborg: 'یوتبوری', malmo: 'مالمو', uppsala: 'اوپسالا' },
};

function cityLinks(lang: Language): GuideInlineLink[] {
  return CITY_HUBS.map((hub) => ({
    phrase: CITY_NAMES[lang][hub.slug],
    href: cityHubPath(hub.slug),
  }));
}

/** Inline phrases per guide and language. Keep every href on a real route. */
export const GUIDE_INLINE_LINKS: Record<GuideSlug, Record<Language, GuideInlineLink[]>> = {
  'fika-planning': {
    en: [
      { phrase: 'create a Fika event', href: eventsFilterPath({ category: 'FIKA' }) },
      { phrase: 'Our city guides', href: '/guides' },
      { phrase: 'Hosting is free', href: '/guides/host-a-safe-meetup' },
    ],
    sv: [
      { phrase: 'skapa ett Fika-evenemang', href: eventsFilterPath({ category: 'FIKA' }) },
      { phrase: 'Våra stadsguider', href: '/guides' },
      { phrase: 'Det är gratis att arrangera', href: '/guides/host-a-safe-meetup' },
    ],
    fa: [
      { phrase: 'یک ایونت فیکا', href: eventsFilterPath({ category: 'FIKA' }) },
      { phrase: 'راهنمای شهرهای ما', href: '/guides' },
      { phrase: 'میزبانی رایگان است', href: '/guides/host-a-safe-meetup' },
    ],
  },
  'iranian-events-stockholm': {
    en: [
      { phrase: 'events page', href: eventsFilterPath({ city: 'Stockholm' }) },
      { phrase: 'Stockholm', href: '/cities/stockholm' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'concert', href: '/guides/iranian-concerts-culture-nights-sweden' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: eventsFilterPath({ city: 'Stockholm' }) },
      { phrase: 'Stockholm', href: '/cities/stockholm' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'konsert', href: '/guides/iranian-concerts-culture-nights-sweden' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: eventsFilterPath({ city: 'Stockholm' }) },
      { phrase: 'استکهلم', href: '/cities/stockholm' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'کنسرت', href: '/guides/iranian-concerts-culture-nights-sweden' },
    ],
  },
  'iranian-events-goteborg': {
    en: [
      { phrase: 'events page', href: eventsFilterPath({ city: 'Göteborg' }) },
      { phrase: 'Gothenburg', href: '/cities/goteborg' },
      { phrase: 'fika', href: '/guides/fika-planning' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: eventsFilterPath({ city: 'Göteborg' }) },
      { phrase: 'Göteborg', href: '/cities/goteborg' },
      { phrase: 'fika', href: '/guides/fika-planning' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: eventsFilterPath({ city: 'Göteborg' }) },
      { phrase: 'یوتبوری', href: '/cities/goteborg' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
    ],
  },
  'iranian-events-malmo': {
    en: [
      { phrase: 'events page', href: eventsFilterPath({ city: 'Malmö' }) },
      { phrase: 'Malmö', href: '/cities/malmo' },
      { phrase: 'fika', href: '/guides/fika-planning' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: eventsFilterPath({ city: 'Malmö' }) },
      { phrase: 'Malmö', href: '/cities/malmo' },
      { phrase: 'fika', href: '/guides/fika-planning' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: eventsFilterPath({ city: 'Malmö' }) },
      { phrase: 'مالمو', href: '/cities/malmo' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
    ],
  },
  'iranian-events-uppsala': {
    en: [
      { phrase: 'events list', href: eventsFilterPath({ city: 'Uppsala' }) },
      { phrase: 'Uppsala', href: '/cities/uppsala' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'hosting', href: '/guides/host-a-safe-meetup' },
    ],
    sv: [
      { phrase: 'evenemangslistan', href: eventsFilterPath({ city: 'Uppsala' }) },
      { phrase: 'Uppsala', href: '/cities/uppsala' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'kultur', href: '/guides/iranian-concerts-culture-nights-sweden' },
    ],
    fa: [
      { phrase: 'فهرست ایونت‌ها', href: eventsFilterPath({ city: 'Uppsala' }) },
      { phrase: 'اوپسالا', href: '/cities/uppsala' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'فرهنگ', href: '/guides/iranian-concerts-culture-nights-sweden' },
    ],
  },
  'nowruz-events-sweden': {
    en: [
      { phrase: 'events page', href: '/events' },
      ...cityLinks('en'),
      { phrase: 'Yalda', href: '/guides/yalda-events-sweden' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'safe meetup', href: '/guides/host-a-safe-meetup' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: '/events' },
      ...cityLinks('sv'),
      { phrase: 'Yalda', href: '/guides/yalda-events-sweden' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'trygg träff', href: '/guides/host-a-safe-meetup' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: '/events' },
      ...cityLinks('fa'),
      { phrase: 'یلدا', href: '/guides/yalda-events-sweden' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'دورهمی امن', href: '/guides/host-a-safe-meetup' },
    ],
  },
  'yalda-events-sweden': {
    en: [
      { phrase: 'events page', href: '/events' },
      ...cityLinks('en'),
      { phrase: 'Nowruz', href: '/guides/nowruz-events-sweden' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'safe meetup', href: '/guides/host-a-safe-meetup' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: '/events' },
      ...cityLinks('sv'),
      { phrase: 'Nowruz', href: '/guides/nowruz-events-sweden' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'trygg träff', href: '/guides/host-a-safe-meetup' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: '/events' },
      ...cityLinks('fa'),
      { phrase: 'نوروز', href: '/guides/nowruz-events-sweden' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'دورهمی امن', href: '/guides/host-a-safe-meetup' },
    ],
  },
  'student-life-sweden': {
    en: [
      { phrase: 'events page', href: eventsFilterPath({ city: 'Uppsala' }) },
      { phrase: 'Uppsala', href: '/cities/uppsala' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'culture', href: '/guides/iranian-concerts-culture-nights-sweden' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: eventsFilterPath({ city: 'Uppsala' }) },
      { phrase: 'Uppsala', href: '/cities/uppsala' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'kultur', href: '/guides/iranian-concerts-culture-nights-sweden' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: eventsFilterPath({ city: 'Uppsala' }) },
      { phrase: 'اوپسالا', href: '/cities/uppsala' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'فرهنگ', href: '/guides/iranian-concerts-culture-nights-sweden' },
    ],
  },
  'host-a-safe-meetup': {
    en: [
      { phrase: 'create an event', href: '/events' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'community guidelines', href: '/guidelines' },
    ],
    sv: [
      { phrase: 'skapa ett evenemang', href: '/events' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'gemenskapsreglerna', href: '/guidelines' },
    ],
    fa: [
      { phrase: 'ایونت بسازد', href: '/events' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'قواعد جامعه', href: '/guidelines' },
    ],
  },
  'ramadan-eid-events-sweden': {
    en: [
      { phrase: 'events page', href: '/events' },
      ...cityLinks('en'),
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'safe meetup', href: '/guides/host-a-safe-meetup' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: '/events' },
      ...cityLinks('sv'),
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'trygg träff', href: '/guides/host-a-safe-meetup' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: '/events' },
      ...cityLinks('fa'),
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'دورهمی امن', href: '/guides/host-a-safe-meetup' },
    ],
  },
  'iranian-events-sweden': {
    en: [
      { phrase: 'events page', href: '/events' },
      ...cityLinks('en'),
      { phrase: 'Nowruz', href: '/guides/nowruz-events-sweden' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'Persian concerts', href: '/guides/iranian-concerts-culture-nights-sweden' },
      { phrase: 'meet Iranians in Sweden', href: '/guides/meet-iranians-sweden' },
      { phrase: 'safe meetup', href: '/guides/host-a-safe-meetup' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: '/events' },
      ...cityLinks('sv'),
      { phrase: 'Nowruz', href: '/guides/nowruz-events-sweden' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'persiska konserter', href: '/guides/iranian-concerts-culture-nights-sweden' },
      { phrase: 'träffa iranier i Sverige', href: '/guides/meet-iranians-sweden' },
      { phrase: 'trygg träff', href: '/guides/host-a-safe-meetup' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: '/events' },
      ...cityLinks('fa'),
      { phrase: 'نوروز', href: '/guides/nowruz-events-sweden' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'کنسرت‌های فارسی', href: '/guides/iranian-concerts-culture-nights-sweden' },
      { phrase: 'ایرانیان در سوئد را ببینی', href: '/guides/meet-iranians-sweden' },
      { phrase: 'دورهمی امن', href: '/guides/host-a-safe-meetup' },
    ],
  },
  'meet-iranians-sweden': {
    en: [
      { phrase: 'events page', href: '/events' },
      ...cityLinks('en'),
      { phrase: 'Iranian events in Sweden', href: '/guides/iranian-events-sweden' },
      { phrase: 'fika planning guide', href: '/guides/fika-planning' },
      { phrase: 'safe meetup', href: '/guides/host-a-safe-meetup' },
      { phrase: 'community guidelines', href: '/guidelines' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: '/events' },
      ...cityLinks('sv'),
      { phrase: 'iranska evenemang i Sverige', href: '/guides/iranian-events-sweden' },
      { phrase: 'fikaplaneringsguide', href: '/guides/fika-planning' },
      { phrase: 'trygg träff', href: '/guides/host-a-safe-meetup' },
      { phrase: 'gemenskapsreglerna', href: '/guidelines' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: '/events' },
      ...cityLinks('fa'),
      { phrase: 'ایونت‌های ایرانیان در سوئد', href: '/guides/iranian-events-sweden' },
      { phrase: 'برنامه‌ریزی فیکا', href: '/guides/fika-planning' },
      { phrase: 'دورهمی امن', href: '/guides/host-a-safe-meetup' },
      { phrase: 'قواعد جامعه', href: '/guidelines' },
    ],
  },
  'iranian-concerts-culture-nights-sweden': {
    en: [
      { phrase: 'events page', href: eventsFilterPath({ category: 'CULTURE' }) },
      ...cityLinks('en'),
      { phrase: 'Nowruz', href: '/guides/nowruz-events-sweden' },
      { phrase: 'Yalda', href: '/guides/yalda-events-sweden' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'safe meetup', href: '/guides/host-a-safe-meetup' },
    ],
    sv: [
      { phrase: 'evenemangssidan', href: eventsFilterPath({ category: 'CULTURE' }) },
      ...cityLinks('sv'),
      { phrase: 'Nowruz', href: '/guides/nowruz-events-sweden' },
      { phrase: 'Yalda', href: '/guides/yalda-events-sweden' },
      { phrase: 'fika', href: '/guides/fika-planning' },
      { phrase: 'trygg träff', href: '/guides/host-a-safe-meetup' },
    ],
    fa: [
      { phrase: 'صفحهٔ ایونت‌ها', href: eventsFilterPath({ category: 'CULTURE' }) },
      ...cityLinks('fa'),
      { phrase: 'نوروز', href: '/guides/nowruz-events-sweden' },
      { phrase: 'یلدا', href: '/guides/yalda-events-sweden' },
      { phrase: 'فیکا', href: '/guides/fika-planning' },
      { phrase: 'دورهمی امن', href: '/guides/host-a-safe-meetup' },
    ],
  },
};

/**
 * Split one paragraph into plain text and anchor segments. The first
 * occurrence of each phrase in the article is linked; later mentions stay
 * plain text. Returns the original paragraph unchanged when no phrase matches.
 */
export function splitGuideParagraph(
  paragraph: string,
  links: GuideInlineLink[],
  used: Set<number>
): GuideParagraphSegment[] {
  const segments: GuideParagraphSegment[] = [];
  const lower = paragraph.toLowerCase();
  let cursor = 0;
  while (cursor < paragraph.length) {
    let bestIndex = -1;
    let bestLink = -1;
    for (let i = 0; i < links.length; i += 1) {
      if (used.has(i)) continue;
      const index = lower.indexOf(links[i].phrase.toLowerCase(), cursor);
      if (index === -1) continue;
      if (bestIndex === -1 || index < bestIndex) {
        bestIndex = index;
        bestLink = i;
      }
    }
    if (bestLink === -1) break;
    if (bestIndex > cursor) segments.push(paragraph.slice(cursor, bestIndex));
    const link = links[bestLink];
    segments.push({
      href: link.href,
      label: paragraph.slice(bestIndex, bestIndex + link.phrase.length),
    });
    used.add(bestLink);
    cursor = bestIndex + link.phrase.length;
  }
  if (segments.length === 0) return [paragraph];
  if (cursor < paragraph.length) segments.push(paragraph.slice(cursor));
  return segments;
}
