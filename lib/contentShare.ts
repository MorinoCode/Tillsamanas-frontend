import { CITY_HUB_COPY } from './cityPages';
import { GUIDE_COPY } from './guideCopy';
import { guidePath, type GuideSlug } from './guides';
import type { CityHubSlug } from './cities';
import type { Language } from './i18n';
import { shareTargets, type EventShareTargets } from './eventShare';
import { LANGUAGES, localizedHref } from './routes';
import { SITE_URL } from './siteConfig';
import { truncateAtWord } from './text';

/**
 * Share captions, canonical URLs and channel links for guide articles and city
 * hubs. They reuse the event share kit: each caption is the localized page
 * title, a short summary and the canonical localized URL. Outbound channel
 * links carry a channel marker while the canonical URL stays clean.
 */

const MAX_SNIPPET = 140;

const DETAILS_LABEL: Record<Language, { guide: string; city: string }> = {
  fa: { guide: 'خواندن راهنما', city: 'دیدن راهنمای شهر' },
  sv: { guide: 'Läs guiden', city: 'Läs stadsguiden' },
  en: { guide: 'Read the guide', city: 'Read the city guide' },
};

function absoluteUrl(lang: Language, path: string): string {
  return new URL(localizedHref(lang, path), SITE_URL).toString();
}

export function guideShareUrl(slug: GuideSlug, lang: Language): string {
  return absoluteUrl(lang, guidePath(slug));
}

export function cityShareUrl(slug: CityHubSlug, lang: Language): string {
  return absoluteUrl(lang, `/cities/${slug}`);
}

function contentBody(title: string, summary: string): string {
  return `${title}\n\n${truncateAtWord(summary, MAX_SNIPPET)}`;
}

function contentCaption(
  title: string,
  summary: string,
  url: string,
  detailsLabel: string
): string {
  return `${contentBody(title, summary)}\n\n${detailsLabel}: ${url}`;
}

/** Ready-to-post captions for one guide article, one per page language. */
export function guideShareCaptions(slug: GuideSlug): Record<Language, string> {
  const captions = {} as Record<Language, string>;
  for (const lang of LANGUAGES) {
    const copy = GUIDE_COPY[slug][lang];
    captions[lang] = contentCaption(
      copy.metaTitle,
      copy.metaDescription,
      guideShareUrl(slug, lang),
      DETAILS_LABEL[lang].guide
    );
  }
  return captions;
}

/** Channel share links for one guide article in the page language. */
export function guideShareTargets(slug: GuideSlug, lang: Language): EventShareTargets {
  const copy = GUIDE_COPY[slug][lang];
  const body = contentBody(copy.metaTitle, copy.metaDescription);
  return shareTargets(body, guideShareUrl(slug, lang));
}

/** Ready-to-post captions for one city hub, one per page language. */
export function cityShareCaptions(slug: CityHubSlug): Record<Language, string> {
  const captions = {} as Record<Language, string>;
  for (const lang of LANGUAGES) {
    const copy = CITY_HUB_COPY[slug][lang];
    captions[lang] = contentCaption(
      copy.metaTitle,
      copy.metaDescription,
      cityShareUrl(slug, lang),
      DETAILS_LABEL[lang].city
    );
  }
  return captions;
}

/** Channel share links for one city hub in the page language. */
export function cityShareTargets(slug: CityHubSlug, lang: Language): EventShareTargets {
  const copy = CITY_HUB_COPY[slug][lang];
  const body = contentBody(copy.metaTitle, copy.metaDescription);
  return shareTargets(body, cityShareUrl(slug, lang));
}
