import { guideCopy as ramadanEidEventsSweden } from './guide-copy/ramadan-eid-events-sweden';
import { guideCopy as iranianConcertsCultureNightsSweden } from './guide-copy/iranian-concerts-culture-nights-sweden';
import { guideCopy as iranianEventsSweden } from './guide-copy/iranian-events-sweden';
import { guideCopy as meetIraniansSweden } from './guide-copy/meet-iranians-sweden';
import type { GuideCopy } from './guide-copy/types';

/**
 * Editorial copy for the guides added after the original nine: Ramadan/Eid,
 * concerts/culture, national Iranian events and meeting Iranians in Sweden.
 */
export const EXTRA_GUIDE_COPY: Record<
  | 'ramadan-eid-events-sweden'
  | 'iranian-concerts-culture-nights-sweden'
  | 'iranian-events-sweden'
  | 'meet-iranians-sweden',
  Record<'fa' | 'sv' | 'en', GuideCopy>
> = {
  'ramadan-eid-events-sweden': ramadanEidEventsSweden,
  'iranian-concerts-culture-nights-sweden': iranianConcertsCultureNightsSweden,
  'iranian-events-sweden': iranianEventsSweden,
  'meet-iranians-sweden': meetIraniansSweden,
};
