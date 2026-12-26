import {
  cardAlt,
  cardContent,
  EVENT_CARD_HEIGHT,
  EVENT_CARD_WIDTH,
  type EventCardContent,
  type EventCardImage,
} from './eventCard';
import type { Language } from './i18n';

/**
 * Title preview cards for static editorial pages: the guides index, every
 * guide article and each city hub. They reuse the event card renderer and its
 * fonts through `next/og`, with no API call.
 */
export type ContentCardKind = 'guides' | 'cities';

/**
 * Card path for one content page. The guides index has no slug:
 * `/og/guides/<lang>`, guide articles `/og/guides/<slug>/<lang>`, city hubs
 * `/og/cities/<slug>/<lang>`.
 */
export function contentCardPath(kind: ContentCardKind, lang: Language, slug?: string): string {
  return slug
    ? `/og/${kind}/${encodeURIComponent(slug)}/${lang}`
    : `/og/${kind}/${lang}`;
}

/** Every layout value a guide or city card draws for its heading and section line. */
export function contentCardContent(
  title: string,
  section: string,
  lang: Language
): EventCardContent {
  return cardContent(title, section, lang);
}

/** Social metadata image for a guide or city page. */
export function contentCardImage(
  url: string,
  title: string,
  section: string,
  lang: Language
): EventCardImage {
  const content = contentCardContent(title, section, lang);
  return {
    url,
    width: EVENT_CARD_WIDTH,
    height: EVENT_CARD_HEIGHT,
    type: 'image/png',
    alt: cardAlt(content),
  };
}
