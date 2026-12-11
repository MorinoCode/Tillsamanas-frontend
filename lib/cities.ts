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
