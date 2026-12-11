import { DICTIONARY, planWhenLabel, type Language } from './i18n';

const UNKNOWN_LOCATION: Record<Language, string> = {
  fa: 'مکان نامشخص',
  sv: 'Plats ej angiven',
  en: 'Location not specified',
};

const SAME_CITY: Record<Language, string> = {
  fa: 'همین شهر',
  sv: 'Samma stad',
  en: 'Same city',
};

/**
 * One threshold and one set of labels for every distance readout. The nearby
 * card and the profile modal used to duplicate this; the card was fixed to say
 * "Same city" while the modal still printed "0 km away".
 */
export function formatDistance(
  distanceKm: number | null | undefined,
  lang: Language
): { value: string; suffix: string } | null {
  if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm)) return null;
  if (distanceKm < 1) return { value: SAME_CITY[lang], suffix: '' };
  return { value: `${distanceKm} ${DICTIONARY[lang].km}`, suffix: DICTIONARY[lang].away };
}

/**
 * One formatter for venue/city. A missing part must never leave a dangling
 * separator or silently inherit a city.
 */
export function formatLocation(
  venue: string | null | undefined,
  city: string | null | undefined,
  lang: Language
): string {
  const cleanVenue = venue?.trim() || '';
  const cleanCity = city?.trim() || '';
  const normalizedVenue = cleanVenue.toLowerCase();
  const normalizedCity = cleanCity.toLowerCase();
  const venueAlreadyNamesCity =
    normalizedVenue === normalizedCity ||
    normalizedVenue
      .split(',')
      .some((part) => part.trim() === normalizedCity);
  if (cleanVenue && cleanCity && !venueAlreadyNamesCity) {
    return `${cleanVenue}, ${cleanCity}`;
  }
  return cleanVenue || cleanCity || UNKNOWN_LOCATION[lang];
}

export function formatPlanWhenAndLocation(
  when: string | null | undefined,
  location: string | null | undefined,
  lang: Language
): string {
  const parts = [planWhenLabel(when?.trim(), lang), formatLocation(undefined, location, lang)].filter(
    Boolean
  ) as string[];
  return parts.join(' · ');
}
