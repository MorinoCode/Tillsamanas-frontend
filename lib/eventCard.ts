import { eventLocalizedTitle } from './eventFacts';
import type { Language } from './i18n';
import { truncateAtWord } from './text';
import { formatEventDate } from './time';
import type { EventItem } from './types';

/**
 * Generated 1200×630 link preview cards. Public events without a cover image,
 * guide pages and city hubs each get a card with a title, a section or meta
 * line, and the brand. Events with their own cover image keep that image.
 */
export const EVENT_CARD_WIDTH = 1200;
export const EVENT_CARD_HEIGHT = 630;
export const EVENT_CARD_BRAND = 'Tillsamanas';
const EVENT_CARD_DOMAIN = 'tillsamanas.se';

/** Localized card labels, the Latin wordmark beside the Persian brand and text direction. */
const CARD_LOCALE: Record<
  Language,
  { brandLabel: string; brandSecondary: string; rtl: boolean }
> = {
  fa: { brandLabel: 'تیل‌ساماناس', brandSecondary: 'Tillsamanas', rtl: true },
  sv: { brandLabel: 'Tillsamanas', brandSecondary: '', rtl: false },
  en: { brandLabel: 'Tillsamanas', brandSecondary: '', rtl: false },
};

const MAX_CARD_TITLE = 84;
const LONG_TITLE = 52;

export interface EventCardContent {
  title: string;
  /** Section, date or city line under the title; empty means the row is omitted. */
  meta: string;
  titleSize: number;
  /** `break-all` lets an unbroken run wrap in the image renderer instead of clipping. */
  titleBreak: 'normal' | 'break-all';
  brand: string;
  brandLabel: string;
  brandSecondary: string;
  domain: string;
  rtl: boolean;
}

export interface EventCardImage {
  url: string;
  width: number;
  height: number;
  type: string;
  alt: string;
}

/** Every layout value one card draws for a localized title and section line. */
export function cardContent(title: string, meta: string, lang: Language): EventCardContent {
  const cleanTitle = truncateAtWord(title, MAX_CARD_TITLE);
  const cleanMeta = meta.trim();
  const locale = CARD_LOCALE[lang];

  return {
    title: cleanTitle,
    meta: cleanMeta,
    titleSize: cleanTitle.length > LONG_TITLE ? 48 : 62,
    titleBreak: cleanTitle.split(' ').some((word) => word.length > 24) ? 'break-all' : 'normal',
    brand: EVENT_CARD_BRAND,
    brandLabel: locale.brandLabel,
    brandSecondary: locale.brandSecondary,
    domain: EVENT_CARD_DOMAIN,
    rtl: locale.rtl,
  };
}

/** Accessible description that matches the title and section drawn on the card. */
export function cardAlt(content: EventCardContent): string {
  return [content.title, content.meta].filter(Boolean).join(' — ') || EVENT_CARD_BRAND;
}

/** Every fact and layout value the event preview card draws for one event. */
export function eventCardContent(event: EventItem, lang: Language): EventCardContent {
  const date = formatEventDate(event.startsAt, lang);
  const city = event.city.trim();
  return cardContent(
    eventLocalizedTitle(event, lang),
    [date, city].filter(Boolean).join(' · '),
    lang
  );
}

/** Path of the generated card for one public event in one language. */
export function eventCardPath(lang: Language, id: string): string {
  return `/og/events/${encodeURIComponent(id)}/${lang}`;
}

/**
 * Event edit token appended to the generated card URL so an edited event gets
 * a fresh social preview before the one-hour cache expires. Empty or blank
 * timestamps add no query string.
 */
function cardVersion(updatedAt: string | undefined): string {
  const version = updatedAt?.trim();
  return version ? `?v=${encodeURIComponent(version)}` : '';
}

/** Social metadata image for an event that has no cover image of its own. */
export function eventCardImage(event: EventItem, lang: Language): EventCardImage {
  const content = eventCardContent(event, lang);
  return {
    url: `${eventCardPath(lang, event.id)}${cardVersion(event.updatedAt)}`,
    width: EVENT_CARD_WIDTH,
    height: EVENT_CARD_HEIGHT,
    type: 'image/png',
    alt: cardAlt(content),
  };
}
