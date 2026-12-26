import { DICTIONARY, type Language } from './i18n';
import { formatEventDate, formatEventTime } from './time';
import type { EventItem } from './types';

/**
 * One owner for the event facts shown on cards, pages, modals and captions:
 * the localized time range and the price/free label. Keeping these in one
 * place stops a caption from saying something different from the page.
 */
export function eventWhenLabel(
  event: Pick<EventItem, 'startsAt' | 'endsAt'>,
  lang: Language
): string {
  const start = formatEventDate(event.startsAt, lang);
  const endTime = event.endsAt ? formatEventTime(event.endsAt, lang) : '';
  return endTime ? `${start} – ${endTime}` : start;
}

export function eventPriceLabel(event: Pick<EventItem, 'priceSEK'>, lang: Language): string {
  return event.priceSEK === 0 ? DICTIONARY[lang].free : `${event.priceSEK} kr`;
}

/**
 * The title shown for an event in one language: the Persian page prefers the
 * Persian title when one exists, and falls back to the main title otherwise.
 */
export function eventLocalizedTitle(
  event: Pick<EventItem, 'title' | 'persianTitle'>,
  lang: Language
): string {
  const title = event.title.trim();
  if (lang !== 'fa') return title;
  return event.persianTitle?.trim() || title;
}
