import { SWEDISH_CITIES, type SwedishCity } from './cities';
import { EVENT_CATEGORIES, type EventCategory, type Language } from './i18n';
import { localizedHref } from './routes';

/**
 * Linkable filters for the public events page.
 *
 * Only controlled values from the app's own city and category lists are
 * accepted, so a shared or crawled URL cannot inject arbitrary text into the
 * API query. Unknown or malformed values are simply ignored. The page keeps
 * its normal `/events` canonical tag; filtered URLs are for navigation.
 */
export interface EventFilterValues {
  city?: SwedishCity;
  category?: EventCategory;
  /** Upcoming events only, in Swedish time; the weekend starts Friday evening. */
  when?: EventWhen;
  /** Only events that cost nothing. */
  free?: true;
}

export type EventWhen = 'today' | 'weekend';

const ALLOWED_CITIES = new Set<string>(SWEDISH_CITIES);
const ALLOWED_CATEGORIES = new Set<string>(EVENT_CATEGORIES);

/** Read supported city and category filters from a URL query string. */
export function parseEventFilters(search: string | URLSearchParams): EventFilterValues {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const rawCity = params.get('city');
  const rawCategory = params.get('category');
  const filters: EventFilterValues = {};
  if (rawCity && ALLOWED_CITIES.has(rawCity)) filters.city = rawCity as SwedishCity;
  if (rawCategory && ALLOWED_CATEGORIES.has(rawCategory)) {
    filters.category = rawCategory as EventCategory;
  }
  const rawWhen = params.get('when');
  if (rawWhen === 'today' || rawWhen === 'weekend') filters.when = rawWhen;
  if (params.get('free') === '1') filters.free = true;
  return filters;
}

/** Locale-free `/events` path with the supported filters in a stable order. */
export function eventsFilterPath(filters: EventFilterValues = {}): string {
  const params = new URLSearchParams();
  if (filters.city) params.set('city', filters.city);
  if (filters.category) params.set('category', filters.category);
  if (filters.when) params.set('when', filters.when);
  if (filters.free) params.set('free', '1');
  const query = params.toString();
  return `/events${query ? `?${query}` : ''}`;
}

/** Localized `/events` URL with the supported filters in a stable order. */
export function eventsFilterHref(lang: Language, filters: EventFilterValues = {}): string {
  const [path, query] = eventsFilterPath(filters).split('?');
  return `${localizedHref(lang, path)}${query ? `?${query}` : ''}`;
}

/**
 * Update the filter params in the current address without navigation.
 * Other params (for example the shareable `?event=<id>`) stay in place.
 */
export function replaceEventFilterParams(
  currentHref: string,
  city: string,
  category: string,
  { when, free }: Pick<EventFilterValues, 'when' | 'free'> = {}
): string {
  const url = new URL(currentHref);
  if (city && city !== 'all' && ALLOWED_CITIES.has(city)) url.searchParams.set('city', city);
  else url.searchParams.delete('city');
  if (category && category !== 'ALL' && ALLOWED_CATEGORIES.has(category)) {
    url.searchParams.set('category', category);
  } else {
    url.searchParams.delete('category');
  }
  if (when) url.searchParams.set('when', when);
  else url.searchParams.delete('when');
  if (free) url.searchParams.set('free', '1');
  else url.searchParams.delete('free');
  return `${url.pathname}${url.search}${url.hash}`;
}
