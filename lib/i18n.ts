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

export const EVENT_CATEGORIES = ['PARTY', 'CULTURE', 'NIGHTLIFE', 'FIKA', 'SPORTS', 'GAMES'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

type CategoryKey = 'party' | 'culture' | 'nightlife' | 'fika' | 'sports' | 'games';

const CATEGORY_KEY: Record<EventCategory, CategoryKey> = {
  PARTY: 'party',
  CULTURE: 'culture',
  NIGHTLIFE: 'nightlife',
  FIKA: 'fika',
  SPORTS: 'sports',
  GAMES: 'games',
};

/** A raw category enum is API data, never interface copy. Unknown values stay blank. */
export function categoryLabel(category: string | null | undefined, lang: Language): string {
  const key = CATEGORY_KEY[category as EventCategory];
  return key ? DICTIONARY[lang][key] : '';
}

/** The API stores canonical English plan values; show them in the page language. */
export function planTypeLabel(type: string | null | undefined, lang: Language): string {
  if (!type) return '';
  return (DICTIONARY[lang].planType as Record<string, string>)[type] ?? type;
}

/** Preset interests are stored in English; show them in the page language. */
export function interestLabel(interest: string, lang: Language): string {
  return (DICTIONARY[lang].interest as Record<string, string>)[interest] ?? interest;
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
  return (DICTIONARY[lang].planWhen as Record<string, string>)[when] ?? when;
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