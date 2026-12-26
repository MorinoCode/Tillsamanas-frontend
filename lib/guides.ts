/**
 * Guide slugs and URL rules for the localized guide articles.
 *
 * Guides are static editorial pages (`/guides`, `/guides/<slug>`, plus the
 * `/sv` and `/en` prefixes). This module has no imports so middleware and the
 * route helpers can use it without pulling in metadata or copy.
 */
export const GUIDE_SLUGS = [
  'fika-planning',
  'iranian-events-stockholm',
  'iranian-events-goteborg',
  'iranian-events-malmo',
  'iranian-events-uppsala',
  'nowruz-events-sweden',
  'yalda-events-sweden',
  'ramadan-eid-events-sweden',
  'iranian-concerts-culture-nights-sweden',
  'student-life-sweden',
  'host-a-safe-meetup',
  'iranian-events-sweden',
  'meet-iranians-sweden',
] as const;

export type GuideSlug = (typeof GUIDE_SLUGS)[number];

/** Unprefixed path of one guide article: `/guides/<slug>`. */
export function guidePath(slug: GuideSlug): string {
  return `/guides/${slug}`;
}

export function isGuideSlug(value: string | undefined): value is GuideSlug {
  return !!value && (GUIDE_SLUGS as readonly string[]).includes(value);
}

/** Whether a locale-free path is the guides index or one known guide article. */
export function isGuidePath(path: string): boolean {
  if (path === '/guides') return true;
  return path.startsWith('/guides/') && isGuideSlug(path.slice('/guides/'.length));
}
