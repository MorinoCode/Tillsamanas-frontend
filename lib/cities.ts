/**
 * Mirrors the backend's controlled city list. The API rejects anything else, so
 * a free-text city in the UI would be a promise the server cannot keep.
 */
export const SWEDISH_CITIES = [
  'Stockholm',
  'Göteborg',
  'Malmö',
  'Uppsala',
  'Västerås',
  'Örebro',
  'Linköping',
  'Helsingborg',
  'Jönköping',
  'Norrköping',
  'Lund',
  'Umeå',
  'Gävle',
  'Borås',
  'Södertälje',
  'Eskilstuna',
  'Halmstad',
  'Växjö',
  'Karlstad',
  'Sundsvall',
  'Luleå',
  'Trollhättan',
  'Östersund',
  'Borlänge',
  'Falun',
  'Kalmar',
  'Kristianstad',
  'Skellefteå',
  'Karlskrona',
  'Visby',
] as const;

export type SwedishCity = (typeof SWEDISH_CITIES)[number];

/**
 * Cities that have their own indexable hub page (`/cities/<slug>`, plus the
 * `/sv` and `/en` prefixes). `city` must match the value stored on events so
 * the hub and the event feed cannot disagree about what belongs in a city.
 */
export const CITY_HUBS = [
  { slug: 'stockholm', city: 'Stockholm' },
  { slug: 'goteborg', city: 'Göteborg' },
  { slug: 'malmo', city: 'Malmö' },
  { slug: 'uppsala', city: 'Uppsala' },
] as const satisfies readonly { slug: string; city: SwedishCity }[];

export type CityHub = (typeof CITY_HUBS)[number];
export type CityHubSlug = CityHub['slug'];

/** Unprefixed path of a city hub: `/cities/<slug>`. */
export function cityHubPath(slug: CityHubSlug): string {
  return `/cities/${slug}`;
}

/** Whether a locale-free path is one of the four public city hubs. */
export function isCityHubPath(path: string): boolean {
  return CITY_HUBS.some((hub) => cityHubPath(hub.slug) === path);
}

export function cityHubBySlug(slug: string): CityHub | undefined {
  return CITY_HUBS.find((hub) => hub.slug === slug);
}

/** The hub page for a stored event city, when that city has one. */
export function cityHubForCity(city: string): CityHub | undefined {
  return CITY_HUBS.find((hub) => hub.city === city);
}
