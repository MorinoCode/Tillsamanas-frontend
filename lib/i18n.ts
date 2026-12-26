import type { Language } from './messages';

/** The document language and writing direction each URL language implies. */
export const DOCUMENT_LANG: Record<Language, { lang: Language; dir: 'rtl' | 'ltr' }> = {
  fa: { lang: 'fa', dir: 'rtl' },
  sv: { lang: 'sv', dir: 'ltr' },
  en: { lang: 'en', dir: 'ltr' },
};

export const COUNTRY_LABEL: Record<Language, string> = {
  fa: 'سوئد',
  sv: 'Sverige',
  en: 'Sweden',
};

/** Category reserved for events that the Tillsamanas team hosts itself. */
export const EXCLUSIVE_EVENT_CATEGORY = 'EXCLUSIVE' as const;
/** Source of truth for every selectable category, in display order. */
export const EVENT_CATEGORIES = [
  EXCLUSIVE_EVENT_CATEGORY,
  'PARTY',
  'CULTURE',
  'NIGHTLIFE',
  'FIKA',
  'SPORTS',
  'GAMES',
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];
/** Categories a member can pick when hosting; EXCLUSIVE stays platform-only. */
export const HOST_EVENT_CATEGORIES: readonly EventCategory[] = EVENT_CATEGORIES.filter(
  (category) => category !== EXCLUSIVE_EVENT_CATEGORY
);

type CategoryKey =
  | 'exclusive'
  | 'party'
  | 'culture'
  | 'nightlife'
  | 'fika'
  | 'sports'
  | 'games';

const CATEGORY_KEY: Record<EventCategory, CategoryKey> = {
  EXCLUSIVE: 'exclusive',
  PARTY: 'party',
  CULTURE: 'culture',
  NIGHTLIFE: 'nightlife',
  FIKA: 'fika',
  SPORTS: 'sports',
  GAMES: 'games',
};

/** Read a label only from an own property, never from Object.prototype. */
function ownLabel(map: Record<string, string>, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;
}

/** A raw category enum is API data, never interface copy. Unknown values stay blank. */
export function categoryLabel(category: string | null | undefined, lang: Language): string {
  if (!category || !Object.prototype.hasOwnProperty.call(CATEGORY_KEY, category)) return '';
  return DICTIONARY[lang][CATEGORY_KEY[category as EventCategory]];
}

/** The API stores canonical English plan values; show them in the page language. */
export function planTypeLabel(type: string | null | undefined, lang: Language): string {
  if (!type) return '';
  return ownLabel(DICTIONARY[lang].planType as Record<string, string>, type) ?? type;
}

/** Preset interests are stored in English; show them in the page language. */
export function interestLabel(interest: string, lang: Language): string {
  return ownLabel(DICTIONARY[lang].interest as Record<string, string>, interest) ?? interest;
}

/** Map an edited localized label back to the canonical stored value. */
export function interestValue(value: string): string {
  const normalized = value.trim();
  for (const lang of ['fa', 'sv', 'en'] as const) {
    for (const [canonical, localized] of Object.entries(DICTIONARY[lang].interest)) {
      if (localized.toLocaleLowerCase() === normalized.toLocaleLowerCase()) {
        return canonical;
      }
    }
  }
  return normalized;
}

export function planWhenLabel(when: string | null | undefined, lang: Language): string {
  if (!when) return '';
  return ownLabel(DICTIONARY[lang].planWhen as Record<string, string>, when) ?? when;
}

import { messages as catalogMessages, getAllKeys } from './messages';

type MessageCatalog = typeof import('./messages/fa').default;

const DICTIONARY: Record<Language, MessageCatalog> = {
  fa: catalogMessages.fa,
  sv: catalogMessages.sv,
  en: catalogMessages.en,
};

export { DICTIONARY, getAllKeys };
export type { MessageKey } from './messages';
export type { Language } from './messages';