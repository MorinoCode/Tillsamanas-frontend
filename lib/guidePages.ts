import type { Metadata } from 'next';
import { contentCardContent, contentCardImage, contentCardPath } from './contentCard';
import type { EventCardContent, EventCardImage } from './eventCard';
import { GUIDE_SLUGS, guidePath, type GuideSlug } from './guides';
import {
  GUIDE_COPY,
  GUIDE_PAGE_LABELS,
  GUIDES_INDEX_COPY,
  guideDates,
} from './guideCopy';
import type { Language } from './i18n';
import { alternatesFor, localizedHref } from './routes';
import { OG_LOCALE, alternateOgLocales, shareCards } from './siteMetadata';
import { SITE_URL } from './siteConfig';
import {
  ORGANIZATION_ID,
  SCHEMA_LANGUAGE,
  canonicalAbsoluteUrl,
  organizationNode,
} from './structuredData';

/**
 * Metadata and structured data for the localized guide pages. Copy lives in
 * `lib/guideCopy.ts`.
 *
 * Structured data stays to Organization + Article/CollectionPage +
 * ItemList/BreadcrumbList: no FAQPage, LocalBusiness or SearchAction.
 */

/** Card model for the guides index: its heading and section line. */
export function guideIndexCardContent(lang: Language): EventCardContent {
  const copy = GUIDES_INDEX_COPY[lang];
  return contentCardContent(copy.heading, copy.eyebrow, lang);
}

/** Social image for the guides index, drawn by `/og/guides/<lang>`. */
export function guideIndexCardImage(lang: Language): EventCardImage {
  const copy = GUIDES_INDEX_COPY[lang];
  return contentCardImage(
    contentCardPath('guides', lang),
    copy.heading,
    copy.eyebrow,
    lang
  );
}

/** Card model for one guide article: its localized heading and section line. */
export function guideCardContent(slug: GuideSlug, lang: Language): EventCardContent {
  const copy = GUIDE_COPY[slug][lang];
  return contentCardContent(copy.heading, copy.eyebrow, lang);
}

/** Social image for one guide article, drawn by `/og/guides/<slug>/<lang>`. */
export function guideCardImage(slug: GuideSlug, lang: Language): EventCardImage {
  const copy = GUIDE_COPY[slug][lang];
  return contentCardImage(
    contentCardPath('guides', lang, slug),
    copy.heading,
    copy.eyebrow,
    lang
  );
}

/** Title, description, canonical, hreflang and social cards for the guides index. */
export function guidesIndexMetadata(lang: Language): Metadata {
  const copy = GUIDES_INDEX_COPY[lang];
  const alternates = alternatesFor('/guides', lang);
  const canonical = String(alternates.canonical);
  const title = `${copy.metaTitle} | Tillsamanas`;

  return {
    title,
    description: copy.metaDescription,
    alternates,
    ...shareCards(lang, canonical, title, copy.metaDescription, guideIndexCardImage(lang)),
  };
}

/**
 * Title, description, canonical, hreflang and social cards for one guide. Guide
 * pages are editorial articles, so Open Graph uses `type: 'article'` with the
 * same real publication date as the Article markup.
 */
export function guideMetadata(slug: GuideSlug, lang: Language): Metadata {
  const copy = GUIDE_COPY[slug][lang];
  const labels = GUIDE_PAGE_LABELS[lang];
  const alternates = alternatesFor(guidePath(slug), lang);
  const canonical = String(alternates.canonical);
  const title = `${copy.metaTitle} | Tillsamanas`;
  const image = guideCardImage(slug, lang);
  const dates = guideDates(slug);

  return {
    title,
    description: copy.metaDescription,
    alternates,
    openGraph: {
      type: 'article',
      siteName: 'Tillsamanas',
      locale: OG_LOCALE[lang],
      alternateLocale: alternateOgLocales(lang),
      url: canonical,
      title,
      description: copy.metaDescription,
      publishedTime: dates.publishedAt,
      modifiedTime: dates.updatedAt,
      section: labels.guides,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: copy.metaDescription,
      images: [image],
    },
  };
}

function absoluteUrl(path: string): string {
  return canonicalAbsoluteUrl(path);
}

/**
 * JSON-LD for the guides index: the shared Organization, a CollectionPage, an
 * ItemList of every guide article and the Home → Guides breadcrumb. No FAQPage,
 * LocalBusiness or SearchAction markup.
 */
export function guidesIndexGraph(lang: Language): Record<string, unknown> {
  const copy = GUIDES_INDEX_COPY[lang];
  const labels = GUIDE_PAGE_LABELS[lang];
  const url = absoluteUrl(localizedHref(lang, '/guides'));
  const listId = `${url}#guides`;
  const card = guideIndexCardImage(lang);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(lang),
      {
        '@type': 'CollectionPage',
        '@id': `${url}#webpage`,
        url,
        name: copy.heading,
        description: copy.metaDescription,
        inLanguage: SCHEMA_LANGUAGE[lang],
        about: { '@id': ORGANIZATION_ID },
        publisher: { '@id': ORGANIZATION_ID },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: absoluteUrl(card.url),
          width: card.width,
          height: card.height,
        },
        mainEntity: { '@id': listId },
      },
      {
        '@type': 'ItemList',
        '@id': listId,
        name: labels.guides,
        numberOfItems: GUIDE_SLUGS.length,
        itemListElement: GUIDE_SLUGS.map((slug, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: absoluteUrl(localizedHref(lang, guidePath(slug))),
          name: GUIDE_COPY[slug][lang].metaTitle,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: labels.home,
            item: absoluteUrl(localizedHref(lang, '/')),
          },
          { '@type': 'ListItem', position: 2, name: labels.guides, item: url },
        ],
      },
    ],
  };
}

/**
 * JSON-LD for one guide: the shared Organization, the Article and the
 * Home → Guides → article breadcrumb. The Article points at the shared
 * Organization as author and publisher, with real publish and update dates.
 */
export function guidePageGraph(slug: GuideSlug, lang: Language): Record<string, unknown> {
  const copy = GUIDE_COPY[slug][lang];
  const labels = GUIDE_PAGE_LABELS[lang];
  const url = absoluteUrl(localizedHref(lang, guidePath(slug)));
  const guidesUrl = absoluteUrl(localizedHref(lang, '/guides'));
  const card = guideCardImage(slug, lang);
  const dates = guideDates(slug);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(lang),
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: copy.heading,
        description: copy.metaDescription,
        inLanguage: SCHEMA_LANGUAGE[lang],
        datePublished: dates.publishedAt,
        dateModified: dates.updatedAt,
        url,
        image: {
          '@type': 'ImageObject',
          url: absoluteUrl(card.url),
          width: card.width,
          height: card.height,
        },
        mainEntityOfPage: url,
        author: { '@id': ORGANIZATION_ID },
        publisher: { '@id': ORGANIZATION_ID },
        articleSection: labels.guides,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: labels.home,
            item: absoluteUrl(localizedHref(lang, '/')),
          },
          { '@type': 'ListItem', position: 2, name: labels.guides, item: guidesUrl },
          { '@type': 'ListItem', position: 3, name: copy.heading, item: url },
        ],
      },
    ],
  };
}
