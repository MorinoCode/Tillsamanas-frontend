import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { notFound } from 'next/navigation';
import sitemap from '@/app/sitemap';
import PersianGuidesPage, { metadata as persianGuidesMetadata } from '@/app/(fa)/guides/page';
import PersianGuidePage, {
  generateMetadata as persianGuideMetadata,
} from '@/app/(fa)/guides/[slug]/page';
import LocalizedGuidesPage, {
  generateMetadata as localeGuidesMetadata,
} from '@/app/[locale]/guides/page';
import LocalizedGuidePage, {
  generateMetadata as localeGuideMetadata,
} from '@/app/[locale]/guides/[slug]/page';
import { CityPageView } from '@/components/app/pages/CityPageView';
import { Footer } from '@/components/Footer';
import { GuidePageView } from '@/components/info/GuidePageView';
import { GuidesIndexPage } from '@/components/info/GuidesIndexPage';
import { CITY_HUBS, cityHubPath } from '@/lib/cities';
import { CITY_HUB_COPY } from '@/lib/cityPages';
import {
  GUIDE_COPY,
  GUIDE_PAGE_LABELS,
  GUIDES_INDEX_COPY,
  GUIDES_INDEX_UPDATED_AT,
  formatGuideDate,
  guideDates,
} from '@/lib/guideCopy';
import { guideShareCaptions, guideShareTargets, guideShareUrl } from '@/lib/contentShare';
import { CITY_GUIDE } from '@/lib/eventBrowse';
import { CITY_FEED_LINK_LABEL, EVENT_FEED_LINK_LABEL, eventFeedPath } from '@/lib/eventFeed';
import { GUIDE_SHARE_LABELS } from '@/lib/eventShare';
import { GUIDE_INLINE_LINKS } from '@/lib/guideLinks';
import {
  guideCardImage,
  guideIndexCardImage,
  guideMetadata,
  guidePageGraph,
  guidesIndexGraph,
  guidesIndexMetadata,
} from '@/lib/guidePages';
import { GUIDE_SLUGS, guidePath, isGuidePath, isGuideSlug } from '@/lib/guides';
import { DICTIONARY, type Language } from '@/lib/i18n';
import { LANGUAGES } from '@/lib/routes';
import { NOT_FOUND_METADATA, alternateOgLocales } from '@/lib/siteMetadata';
import { LEGAL_NAME, SAFETY_EMAIL } from '@/lib/siteConfig';
import { ORGANIZATION_ID, SCHEMA_LANGUAGE } from '@/lib/structuredData';

const SITE = 'https://tillsamanas.test';
const PERSIAN = /[\u0600-\u06FF]/;

function prefixOf(lang: Language): string {
  return lang === 'fa' ? '' : `/${lang}`;
}

function graphOf(container: HTMLElement): { '@graph': Array<Record<string, unknown>> } {
  const script = container.querySelector('script[type="application/ld+json"]');
  expect(script).not.toBeNull();
  return JSON.parse(script?.textContent ?? '{}') as { '@graph': Array<Record<string, unknown>> };
}

describe('guide config', () => {
  it('lists the thirteen guide slugs and builds their localized paths', () => {
    expect(GUIDE_SLUGS).toEqual([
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
    ]);
    for (const slug of GUIDE_SLUGS) {
      expect(guidePath(slug)).toBe(`/guides/${slug}`);
      expect(isGuideSlug(slug)).toBe(true);
      expect(isGuidePath(`/guides/${slug}`)).toBe(true);
    }
    expect(isGuideSlug('paris')).toBe(false);
    expect(isGuideSlug('')).toBe(false);
    expect(isGuideSlug(undefined)).toBe(false);

    expect(isGuidePath('/guides')).toBe(true);
    expect(isGuidePath('/guides/paris')).toBe(false);
    expect(isGuidePath('/guides/fika-planning/extra')).toBe(false);
    expect(isGuidePath('/guides/')).toBe(false);
    expect(isGuidePath('/events')).toBe(false);
    expect(isGuidePath('/guidesx')).toBe(false);
  });
});

describe('guide copy', () => {
  it('gives the index and every guide substantive, unique copy in all three languages', () => {
    const allowedRelated = new Set([
      '/events',
      '/guidelines',
      '/about',
      '/contact',
      '/auth/register',
      ...CITY_HUBS.map((hub) => cityHubPath(hub.slug)),
      ...GUIDE_SLUGS.map((slug) => guidePath(slug)),
    ]);

    for (const lang of LANGUAGES) {
      const labels = GUIDE_PAGE_LABELS[lang];
      for (const value of Object.values(labels)) {
        expect(value.length).toBeGreaterThan(2);
      }

      const index = GUIDES_INDEX_COPY[lang];
      expect(`${index.metaTitle} | Tillsamanas`.length).toBeLessThanOrEqual(70);
      expect(index.metaDescription.length).toBeGreaterThanOrEqual(80);
      expect(index.metaDescription.length).toBeLessThanOrEqual(170);
      expect(index.eyebrow.length).toBeGreaterThan(2);
      expect(index.heading.length).toBeGreaterThan(10);
      expect(index.intro).toHaveLength(2);
      for (const paragraph of index.intro) expect(paragraph.length).toBeGreaterThan(100);

      const seen = {
        metaTitle: new Set<string>(),
        metaDescription: new Set<string>(),
        heading: new Set<string>(),
      };
      let guidesWithBullets = 0;
      let guidesWithoutBullets = 0;

      for (const slug of GUIDE_SLUGS) {
        const copy = GUIDE_COPY[slug][lang];
        expect(`${copy.metaTitle} | Tillsamanas`.length).toBeLessThanOrEqual(70);
        expect(copy.metaDescription.length).toBeGreaterThanOrEqual(80);
        expect(copy.metaDescription.length).toBeLessThanOrEqual(170);
        expect(copy.eyebrow.length).toBeGreaterThan(5);
        expect(copy.heading.length).toBeGreaterThan(15);
        expect(copy.excerpt.length).toBeGreaterThan(80);
        expect(copy.intro).toHaveLength(2);
        for (const paragraph of copy.intro) expect(paragraph.length).toBeGreaterThan(60);

        expect(copy.sections.length).toBeGreaterThanOrEqual(4);
        const ids = new Set(copy.sections.map((section) => section.id));
        expect(ids.size).toBe(copy.sections.length);
        for (const section of copy.sections) {
          expect(section.id).toMatch(/^[a-z][a-z0-9-]*$/);
          expect(section.title.length).toBeGreaterThan(5);
          expect(section.paragraphs.length).toBeGreaterThan(0);
          for (const paragraph of section.paragraphs) {
            expect(paragraph.length).toBeGreaterThan(60);
          }
          if (section.bullets) {
            expect(section.bullets.length).toBeGreaterThanOrEqual(3);
            for (const bullet of section.bullets) expect(bullet.length).toBeGreaterThan(20);
          }
        }
        if (copy.sections.some((section) => section.bullets && section.bullets.length > 0)) {
          guidesWithBullets += 1;
        } else {
          guidesWithoutBullets += 1;
        }

        expect(labels.relatedTitle.length).toBeGreaterThan(5);
        expect(labels.author.length).toBeGreaterThan(5);
        expect(copy.related.length).toBeGreaterThanOrEqual(3);
        const filteredEvents = /^\/events\?(?:city|category)=[^&#\s]+$/;
        for (const link of copy.related) {
          expect(allowedRelated.has(link.href) || filteredEvents.test(link.href)).toBe(true);
          expect(link.href).not.toBe(guidePath(slug));
          expect(link.label.length).toBeGreaterThan(5);
        }
        // Every guide sends readers to the live events list.
        expect(copy.related.some((link) => link.href === '/events')).toBe(true);

        seen.metaTitle.add(copy.metaTitle);
        seen.metaDescription.add(copy.metaDescription);
        seen.heading.add(copy.heading);
      }

      for (const set of Object.values(seen)) {
        expect(set.size).toBe(GUIDE_SLUGS.length);
      }
      expect(guidesWithBullets).toBeGreaterThanOrEqual(1);
      expect(guidesWithoutBullets).toBeGreaterThanOrEqual(1);

      const langCopy = LANGUAGES.map((code) => JSON.stringify(GUIDE_COPY['fika-planning'][code]));
      expect(new Set(langCopy).size).toBe(3);
    }

    expect(new Set(LANGUAGES.map((code) => JSON.stringify(GUIDES_INDEX_COPY[code]))).size).toBe(3);
    for (const lang of ['sv', 'en'] as const) {
      expect(JSON.stringify(GUIDES_INDEX_COPY[lang])).not.toMatch(PERSIAN);
      for (const slug of GUIDE_SLUGS) {
        expect(JSON.stringify(GUIDE_COPY[slug][lang])).not.toMatch(PERSIAN);
      }
    }
    for (const slug of GUIDE_SLUGS) {
      expect(JSON.stringify(GUIDE_COPY[slug].fa)).toMatch(PERSIAN);
    }

    // Claims are tied to facts that exist in the project: direct chat opens
    // only after an invitation is accepted, never after a join request.
    for (const lang of LANGUAGES) {
      expect(JSON.stringify(GUIDE_COPY['host-a-safe-meetup'][lang])).toContain(SAFETY_EMAIL);
    }
    for (const slug of GUIDE_SLUGS) {
      for (const lang of LANGUAGES) {
        expect(JSON.stringify(GUIDE_COPY[slug][lang])).not.toMatch(
          /invite or join request|inbjudan eller anmälan|دعوت یا درخواست پیوستن/
        );
      }
    }

    // Translations keep the same section structure and related links.
    for (const slug of GUIDE_SLUGS) {
      const shape = (lang: Language) =>
        GUIDE_COPY[slug][lang].sections.map((section) => [
          section.id,
          section.paragraphs.length,
          section.bullets?.length ?? 0,
        ]);
      const related = (lang: Language) =>
        GUIDE_COPY[slug][lang].related.map((link) => link.href);
      expect(shape('sv')).toEqual(shape('fa'));
      expect(shape('en')).toEqual(shape('fa'));
      expect(related('sv')).toEqual(related('fa'));
      expect(related('en')).toEqual(related('fa'));
    }
  });

  it('rewrites the guides index snippet and intro to name every city, season and topic guide', () => {
    const concepts: Record<Language, RegExp[]> = {
      fa: [
        /استکهلم/,
        /یوتبوری/,
        /مالمو/,
        /اوپسالا/,
        /نوروز/,
        /یلدا/,
        /رمضان/,
        /کنسرت/,
        /فیکا/,
        /دانشجویی/,
        /میزبان/,
        /ایونت‌های ایرانیان در سوئد/,
        /دیدن ایرانیان/,
      ],
      sv: [
        /Stockholm/,
        /Göteborg/,
        /Malmö/,
        /Uppsala/,
        /Nowruz/,
        /Yalda/,
        /Ramadan/,
        /konsert/i,
        /fika/i,
        /studentliv/i,
        /värdskap|träff/i,
        /iranska evenemang i Sverige/i,
        /träffa iranier i Sverige/i,
      ],
      en: [
        /Stockholm/,
        /Göteborg/,
        /Malmö/,
        /Uppsala/,
        /Nowruz/,
        /Yalda/,
        /Ramadan/,
        /concert/i,
        /fika/i,
        /student life/i,
        /host/i,
        /Iranian events in Sweden/,
        /meet Iranians in Sweden/i,
      ],
    };
    for (const lang of LANGUAGES) {
      const index = GUIDES_INDEX_COPY[lang];
      for (const text of [index.metaDescription, index.intro.join(' ')]) {
        for (const concept of concepts[lang]) expect(text).toMatch(concept);
      }
    }
  });

  it('connects Nowruz, Yalda and the city guides to each other', () => {
    for (const lang of LANGUAGES) {
      const nowruz = GUIDE_COPY['nowruz-events-sweden'][lang].related.map((link) => link.href);
      const yalda = GUIDE_COPY['yalda-events-sweden'][lang].related.map((link) => link.href);
      expect(nowruz).toContain('/guides/yalda-events-sweden');
      expect(yalda).toContain('/guides/nowruz-events-sweden');
      for (const href of [nowruz, yalda]) {
        expect(href).toContain('/guides/iranian-events-stockholm');
        expect(href).toContain('/guides/iranian-events-goteborg');
        expect(href).toContain('/guides/iranian-events-malmo');
        expect(href).toContain('/guides/iranian-events-uppsala');
      }
      for (const slug of Object.values(CITY_GUIDE)) {
        const cityRelated = GUIDE_COPY[slug][lang].related.map((link) => link.href);
        expect(cityRelated).toContain('/guides/nowruz-events-sweden');
        expect(cityRelated).toContain('/guides/yalda-events-sweden');
      }
    }
  });

  it('connects the national events guide and the meeting guide to each other and the city hubs', () => {
    const cityHubs = [
      '/cities/stockholm',
      '/cities/goteborg',
      '/cities/malmo',
      '/cities/uppsala',
    ];
    for (const lang of LANGUAGES) {
      const events = GUIDE_COPY['iranian-events-sweden'][lang].related.map((link) => link.href);
      const meet = GUIDE_COPY['meet-iranians-sweden'][lang].related.map((link) => link.href);
      expect(events).toContain('/guides/meet-iranians-sweden');
      expect(meet).toContain('/guides/iranian-events-sweden');
      expect(GUIDE_INLINE_LINKS['iranian-events-sweden'][lang].map((link) => link.href)).toContain(
        '/guides/iranian-concerts-culture-nights-sweden'
      );
      for (const hrefs of [events, meet]) {
        for (const hub of cityHubs) expect(hrefs).toContain(hub);
        expect(hrefs).toContain('/guides/nowruz-events-sweden');
        expect(hrefs).toContain('/guides/yalda-events-sweden');
        expect(hrefs).toContain('/guides/ramadan-eid-events-sweden');
        expect(hrefs).toContain('/guides/fika-planning');
        expect(hrefs).toContain('/guides/host-a-safe-meetup');
      }
    }
  });

  it('keeps the target query of each national guide in its title, description, heading and intro', () => {
    const queries: Record<
      'iranian-events-sweden' | 'meet-iranians-sweden',
      Record<Language, RegExp>
    > = {
      'iranian-events-sweden': {
        fa: /ایونت‌های ایرانیان در سوئد/,
        sv: /iranska evenemang i Sverige/i,
        en: /Iranian events in Sweden/,
      },
      'meet-iranians-sweden': {
        fa: /دیدن ایرانیان در سوئد/,
        sv: /träffa iranier i Sverige/i,
        en: /meet Iranians in Sweden/i,
      },
    };
    for (const slug of ['iranian-events-sweden', 'meet-iranians-sweden'] as const) {
      for (const lang of LANGUAGES) {
        const copy = GUIDE_COPY[slug][lang];
        const query = queries[slug][lang];
        expect(copy.metaTitle, `${slug} ${lang} metaTitle`).toMatch(query);
        expect(copy.metaDescription, `${slug} ${lang} metaDescription`).toMatch(query);
        expect(copy.heading, `${slug} ${lang} heading`).toMatch(query);
        expect(copy.intro.join(' '), `${slug} ${lang} intro`).toMatch(query);
      }
    }
  });

  it('links every guide to at least one safe filtered events URL', () => {
    for (const lang of LANGUAGES) {
      for (const slug of GUIDE_SLUGS) {
        const hrefs = [
          ...GUIDE_INLINE_LINKS[slug][lang].map((link) => link.href),
          ...GUIDE_COPY[slug][lang].related.map((link) => link.href),
        ];
        const filtered = hrefs.filter((href) => /^\/events\?(?:city|category)=/.test(href));
        expect(filtered.length, `${slug} ${lang} filtered link`).toBeGreaterThan(0);
        for (const href of filtered) {
          const params = new URLSearchParams(href.split('?')[1]);
          for (const key of params.keys()) expect(['city', 'category']).toContain(key);
        }
      }
    }
  });

  it('publishes real Ramadan, Eid and concert copy with expected dates in all languages', () => {
    const ramadan = GUIDE_COPY['ramadan-eid-events-sweden'];
    expect(JSON.stringify(ramadan.en)).toContain('Sunday 7 February 2027');
    expect(JSON.stringify(ramadan.en)).toContain('Tuesday 9 March 2027');
    expect(JSON.stringify(ramadan.en)).toContain('Friday 28 January 2028');
    expect(JSON.stringify(ramadan.en)).toContain('Saturday 26 February 2028');
    expect(JSON.stringify(ramadan.sv)).toContain('söndag 7 februari 2027');
    expect(JSON.stringify(ramadan.sv)).toContain('tisdag 9 mars 2027');
    expect(JSON.stringify(ramadan.sv)).toContain('fredag 28 januari 2028');
    expect(JSON.stringify(ramadan.fa)).toContain('۷ فوریه ۲۰۲۷');
    expect(JSON.stringify(ramadan.fa)).toContain('۹ مارس ۲۰۲۷');

    const concerts = GUIDE_COPY['iranian-concerts-culture-nights-sweden'];
    expect(JSON.stringify(concerts.en)).toContain('concert');
    expect(JSON.stringify(concerts.sv)).toContain('konsert');
    expect(JSON.stringify(concerts.fa)).toContain('کنسرت');
  });
});

describe('guide metadata', () => {
  it.each(LANGUAGES)('builds index metadata for %s with canonical, hreflang and share cards', (lang) => {
    const copy = GUIDES_INDEX_COPY[lang];
    const canonical = `${prefixOf(lang)}/guides`;
    const title = `${copy.metaTitle} | Tillsamanas`;
    const meta = guidesIndexMetadata(lang);

    expect(meta.title).toBe(title);
    expect(meta.description).toBe(copy.metaDescription);
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates).toEqual({
      canonical,
      languages: {
        fa: '/guides',
        sv: '/sv/guides',
        en: '/en/guides',
        'x-default': '/guides',
      },
    });
    expect(meta.openGraph).toEqual({
      type: 'website',
      siteName: 'Tillsamanas',
      locale: { fa: 'fa_IR', sv: 'sv_SE', en: 'en_US' }[lang],
      alternateLocale: alternateOgLocales(lang),
      url: canonical,
      title,
      description: copy.metaDescription,
      images: [guideIndexCardImage(lang)],
    });
    expect(meta.twitter).toEqual({
      card: 'summary_large_image',
      title,
      description: copy.metaDescription,
      images: [guideIndexCardImage(lang)],
    });
  });

  it('builds distinct, indexable metadata for every guide in every language', () => {
    for (const lang of LANGUAGES) {
      for (const slug of GUIDE_SLUGS) {
        const copy = GUIDE_COPY[slug][lang];
        const dates = guideDates(slug);
        const canonical = `${prefixOf(lang)}${guidePath(slug)}`;
        const title = `${copy.metaTitle} | Tillsamanas`;
        const meta = guideMetadata(slug, lang);

        expect(meta.title).toBe(title);
        expect(meta.description).toBe(copy.metaDescription);
        expect(meta.robots).toBeUndefined();
        expect(meta.alternates).toEqual({
          canonical,
          languages: {
            fa: guidePath(slug),
            sv: `/sv${guidePath(slug)}`,
            en: `/en${guidePath(slug)}`,
            'x-default': guidePath(slug),
          },
        });
        expect(meta.openGraph).toEqual({
          type: 'article',
          siteName: 'Tillsamanas',
          locale: { fa: 'fa_IR', sv: 'sv_SE', en: 'en_US' }[lang],
          alternateLocale: alternateOgLocales(lang),
          url: canonical,
          title,
          description: copy.metaDescription,
          publishedTime: dates.publishedAt,
          modifiedTime: dates.updatedAt,
          section: GUIDE_PAGE_LABELS[lang].guides,
          images: [guideCardImage(slug, lang)],
        });
        expect(meta.twitter).toEqual({
          card: 'summary_large_image',
          title,
          description: copy.metaDescription,
          images: [guideCardImage(slug, lang)],
        });
      }
    }
  });
});

describe('guide structured data', () => {
  it.each(LANGUAGES)(
    'emits Organization, CollectionPage, ItemList and breadcrumb for the %s index',
    (lang) => {
      const copy = GUIDES_INDEX_COPY[lang];
      const labels = GUIDE_PAGE_LABELS[lang];
      const prefix = prefixOf(lang);
      const pageUrl = `${SITE}${prefix}/guides`;
      const homeUrl = lang === 'fa' ? SITE : `${SITE}/${lang}`;
      const graph = guidesIndexGraph(lang) as {
        '@context': string;
        '@graph': Array<Record<string, unknown>>;
      };

      expect(graph['@context']).toBe('https://schema.org');
      expect(graph['@graph'].map((node) => node['@type'])).toEqual([
        'Organization',
        'CollectionPage',
        'ItemList',
        'BreadcrumbList',
      ]);
      const [organization, page, list, breadcrumbs] = graph['@graph'];
      expect(organization).toMatchObject({
        '@type': 'Organization',
        '@id': ORGANIZATION_ID,
        name: 'Tillsamanas',
        legalName: LEGAL_NAME,
        email: SAFETY_EMAIL,
        url: SITE,
      });
      expect(organization).not.toHaveProperty('founder');
      expect(organization).not.toHaveProperty('foundingDate');
      expect(organization).not.toHaveProperty('sameAs');

      const card = guideIndexCardImage(lang);
      expect(page).toEqual({
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: copy.heading,
        description: copy.metaDescription,
        inLanguage: SCHEMA_LANGUAGE[lang],
        about: { '@id': ORGANIZATION_ID },
        publisher: { '@id': ORGANIZATION_ID },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${SITE}${card.url}`,
          width: card.width,
          height: card.height,
        },
        mainEntity: { '@id': `${pageUrl}#guides` },
      });
      expect(list).toEqual({
        '@type': 'ItemList',
        '@id': `${pageUrl}#guides`,
        name: labels.guides,
        numberOfItems: GUIDE_SLUGS.length,
        itemListElement: GUIDE_SLUGS.map((slug, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `${SITE}${prefix}${guidePath(slug)}`,
          name: GUIDE_COPY[slug][lang].metaTitle,
        })),
      });
      expect(breadcrumbs).toEqual({
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: labels.home, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: labels.guides, item: pageUrl },
        ],
      });

      const json = JSON.stringify(graph);
      expect(json).not.toContain('FAQPage');
      expect(json).not.toContain('LocalBusiness');
      expect(json).not.toContain('SearchAction');
    }
  );

  it('emits Organization, Article and breadcrumb for every guide in every language', () => {
    expect(guideDates('fika-planning')).toEqual({
      publishedAt: '2026-12-22',
      updatedAt: '2026-12-24',
    });
    expect(guideDates('student-life-sweden')).toEqual({
      publishedAt: '2026-12-22',
      updatedAt: '2026-12-24',
    });
    expect(guideDates('ramadan-eid-events-sweden')).toEqual({
      publishedAt: '2026-12-24',
      updatedAt: '2026-12-24',
    });
    for (const lang of LANGUAGES) {
      for (const slug of GUIDE_SLUGS) {
        const copy = GUIDE_COPY[slug][lang];
        const dates = guideDates(slug);
        const labels = GUIDE_PAGE_LABELS[lang];
        const prefix = prefixOf(lang);
        const url = `${SITE}${prefix}${guidePath(slug)}`;
        const guidesUrl = `${SITE}${prefix}/guides`;
        const homeUrl = lang === 'fa' ? SITE : `${SITE}/${lang}`;
        const graph = guidePageGraph(slug, lang) as {
          '@context': string;
          '@graph': Array<Record<string, unknown>>;
        };

        expect(graph['@context']).toBe('https://schema.org');
        expect(graph['@graph'].map((node) => node['@type'])).toEqual([
          'Organization',
          'Article',
          'BreadcrumbList',
        ]);
        const [organization, article, breadcrumbs] = graph['@graph'];
        expect(organization).toMatchObject({
          '@type': 'Organization',
          '@id': ORGANIZATION_ID,
          legalName: LEGAL_NAME,
        });
        expect(article).toEqual({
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
            url: `${SITE}${guideCardImage(slug, lang).url}`,
            width: guideCardImage(slug, lang).width,
            height: guideCardImage(slug, lang).height,
          },
          mainEntityOfPage: url,
          author: { '@id': ORGANIZATION_ID },
          publisher: { '@id': ORGANIZATION_ID },
          articleSection: labels.guides,
        });
        expect(breadcrumbs).toEqual({
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: labels.home, item: homeUrl },
            { '@type': 'ListItem', position: 2, name: labels.guides, item: guidesUrl },
            { '@type': 'ListItem', position: 3, name: copy.heading, item: url },
          ],
        });

        const json = JSON.stringify(graph);
        expect(json).not.toContain('FAQPage');
        expect(json).not.toContain('LocalBusiness');
        expect(json).not.toContain('SearchAction');
      }
    }
  });
});

describe('GuidesIndexPage', () => {
  it.each(LANGUAGES)('renders the %s guides index with cards, CTAs and city links', (lang) => {
    const copy = GUIDES_INDEX_COPY[lang];
    const labels = GUIDE_PAGE_LABELS[lang];
    const prefix = prefixOf(lang);
    const view = render(<GuidesIndexPage lang={lang} />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: copy.heading })).toBeInTheDocument();
    for (const paragraph of copy.intro) {
      expect(screen.getByText(paragraph)).toBeInTheDocument();
    }

    const breadcrumb = screen.getByRole('navigation', { name: labels.breadcrumb });
    expect(within(breadcrumb).getByRole('link', { name: labels.home })).toHaveAttribute(
      'href',
      prefix || '/'
    );
    expect(within(breadcrumb).getByText(labels.guides)).toHaveAttribute('aria-current', 'page');

    expect(screen.getByRole('link', { name: labels.eventsCta })).toHaveAttribute(
      'href',
      `${prefix}/events`
    );
    expect(screen.getByRole('link', { name: labels.hostCta })).toHaveAttribute(
      'href',
      `${prefix}/auth/register`
    );
    const feedLink = screen.getByRole('link', { name: EVENT_FEED_LINK_LABEL[lang] });
    expect(feedLink).toHaveAttribute('href', eventFeedPath(lang));
    expect(feedLink).toHaveAttribute('type', 'application/atom+xml');

    const list = screen.getByRole('region', { name: labels.allGuidesCta });
    expect(
      within(list).getByRole('heading', { level: 2, name: labels.allGuidesCta })
    ).toBeInTheDocument();
    const cards = within(list).getAllByRole('article');
    expect(cards).toHaveLength(GUIDE_SLUGS.length);
    for (const [index, slug] of GUIDE_SLUGS.entries()) {
      const guide = GUIDE_COPY[slug][lang];
      const href = `${prefix}${guidePath(slug)}`;
      const card = within(cards[index]);
      expect(card.getByText(guide.eyebrow)).toBeInTheDocument();
      expect(card.getByRole('heading', { level: 3, name: guide.heading })).toBeInTheDocument();
      expect(card.getByRole('link', { name: guide.heading })).toHaveAttribute('href', href);
      expect(card.getByText(guide.excerpt)).toBeInTheDocument();
      expect(card.getByRole('link', { name: labels.readGuide })).toHaveAttribute('href', href);
    }

    const cities = screen.getByRole('navigation', { name: labels.citiesTitle });
    expect(within(cities).getAllByRole('link')).toHaveLength(CITY_HUBS.length);
    for (const hub of CITY_HUBS) {
      expect(
        within(cities).getByRole('link', { name: CITY_HUB_COPY[hub.slug][lang].cityLabel })
      ).toHaveAttribute('href', `${prefix}${cityHubPath(hub.slug)}`);
    }

    expect(graphOf(view.container)['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'CollectionPage',
      'ItemList',
      'BreadcrumbList',
    ]);
    view.unmount();
  });
});

describe('guide real dates', () => {
  it('states the real Nowruz and Yalda dates in every language', () => {
    const nowruz = GUIDE_COPY['nowruz-events-sweden'];
    const nowruzEn = JSON.stringify(nowruz.en);
    const nowruzSv = JSON.stringify(nowruz.sv);
    const nowruzFa = JSON.stringify(nowruz.fa);
    expect(nowruzEn).toContain('Sunday 21 March 2027');
    expect(nowruzEn).toContain('16 March 2027');
    expect(nowruzEn).toContain('2 April 2027');
    expect(nowruzEn).toContain('thirteen-day Nowruz celebration runs from the first day');
    expect(nowruzEn).not.toContain('normal working days');
    expect(nowruzSv).toContain('söndag 21 mars 2027');
    expect(nowruzSv).toContain('Firandet pågår i tretton dagar');
    expect(nowruzSv).not.toContain('arbetsdagar');
    expect(nowruzFa).toContain('۲۱ مارس ۲۰۲۷');
    expect(nowruzFa).toContain('جشن نوروز سیزده روز طول می‌کشد');
    expect(nowruzFa).not.toContain('روز کاری معمولی');

    const yalda = GUIDE_COPY['yalda-events-sweden'];
    expect(JSON.stringify(yalda.en)).toContain('Tuesday 21 December 2027');
    expect(JSON.stringify(yalda.sv)).toContain('tisdag 21 december 2027');
    expect(JSON.stringify(yalda.sv)).toContain('natten till 1 Dey 1406');
    expect(JSON.stringify(yalda.sv)).not.toContain('natten till 30 Azar');
    expect(JSON.stringify(yalda.fa)).toContain('سه‌شنبه ۲۱ دسامبر ۲۰۲۷');
  });

  it('uses the same published and updated dates in byline, Open Graph, Article JSON-LD and sitemap', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    try {
      const entries = await sitemap();
      for (const slug of GUIDE_SLUGS) {
        const dates = guideDates(slug);
        for (const lang of LANGUAGES) {
          const prefix = prefixOf(lang);
          const meta = guideMetadata(slug, lang);
          expect(meta.openGraph).toMatchObject({
            publishedTime: dates.publishedAt,
            modifiedTime: dates.updatedAt,
          });

          const graph = guidePageGraph(slug, lang) as {
            '@graph': Array<Record<string, unknown>>;
          };
          expect(graph['@graph'][1]).toMatchObject({
            '@type': 'Article',
            datePublished: dates.publishedAt,
            dateModified: dates.updatedAt,
          });

          const view = render(<GuidePageView slug={slug} lang={lang} />);
          const times = view.container.querySelectorAll('article header time');
          expect(times).toHaveLength(2);
          expect(times[0]).toHaveAttribute('datetime', dates.publishedAt);
          expect(times[0]).toHaveTextContent(formatGuideDate(dates.publishedAt, lang));
          expect(times[1]).toHaveAttribute('datetime', dates.updatedAt);
          expect(times[1]).toHaveTextContent(formatGuideDate(dates.updatedAt, lang));
          view.unmount();

          expect(
            entries.find((entry) => entry.url === `${SITE}${prefix}${guidePath(slug)}`)
              ?.lastModified
          ).toEqual(new Date(dates.updatedAt));
        }
      }

      const latest = new Date(GUIDES_INDEX_UPDATED_AT);
      expect(latest.toISOString().slice(0, 10)).toBe('2026-12-25');
      for (const lang of LANGUAGES) {
        expect(
          entries.find((entry) => entry.url === `${SITE}${prefixOf(lang)}/guides`)?.lastModified
        ).toEqual(latest);
      }
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe('GuidePageView', () => {
  it('renders the article body, related links and city links for every guide and language', () => {
    for (const lang of LANGUAGES) {
      const labels = GUIDE_PAGE_LABELS[lang];
      const prefix = prefixOf(lang);
      for (const slug of GUIDE_SLUGS) {
        const copy = GUIDE_COPY[slug][lang];
        const view = render(<GuidePageView slug={slug} lang={lang} />);

        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
        expect(screen.getByRole('heading', { level: 1, name: copy.heading })).toBeInTheDocument();
        expect(screen.getByText(copy.eyebrow)).toBeInTheDocument();
        const introTexts = Array.from(
          view.container.querySelectorAll('article header p')
        ).map((node) => node.textContent);
        for (const paragraph of copy.intro) {
          expect(introTexts).toContain(paragraph);
        }

        const breadcrumb = screen.getByRole('navigation', { name: labels.breadcrumb });
        expect(within(breadcrumb).getByRole('link', { name: labels.home })).toHaveAttribute(
          'href',
          prefix || '/'
        );
        expect(within(breadcrumb).getByRole('link', { name: labels.guides })).toHaveAttribute(
          'href',
          `${prefix}/guides`
        );
        expect(within(breadcrumb).getByText(copy.heading)).toHaveAttribute(
          'aria-current',
          'page'
        );

        const article = screen.getByRole('article');
        expect(article.querySelector('header')).toHaveTextContent(labels.author);
        const dates = guideDates(slug);
        const times = view.container.querySelectorAll('article header time');
        expect(times).toHaveLength(2);
        expect(times[0]).toHaveAttribute('datetime', dates.publishedAt);
        expect(times[0]).toHaveTextContent(formatGuideDate(dates.publishedAt, lang));
        expect(times[1]).toHaveAttribute('datetime', dates.updatedAt);
        expect(times[1]).toHaveTextContent(formatGuideDate(dates.updatedAt, lang));
        for (const section of copy.sections) {
          const region = within(article).getByRole('region', { name: section.title });
          expect(
            within(region).getByRole('heading', { level: 2, name: section.title })
          ).toBeInTheDocument();
          const paragraphTexts = Array.from(region.querySelectorAll('p')).map(
            (node) => node.textContent
          );
          for (const paragraph of section.paragraphs) {
            expect(paragraphTexts).toContain(paragraph);
          }
          if (section.bullets) {
            const items = within(region).getAllByRole('listitem');
            expect(items).toHaveLength(section.bullets.length);
            for (const [index, bullet] of section.bullets.entries()) {
              expect(items[index]).toHaveTextContent(bullet);
            }
          } else {
            expect(within(region).queryByRole('list')).toBeNull();
          }
        }

        const related = screen.getByRole('navigation', { name: labels.relatedTitle });
        expect(
          within(related).getByRole('heading', { level: 2, name: labels.relatedTitle })
        ).toBeInTheDocument();
        for (const link of copy.related) {
          expect(within(related).getByRole('link', { name: link.label })).toHaveAttribute(
            'href',
            `${prefix}${link.href}`
          );
        }
        expect(within(related).getByRole('link', { name: labels.allGuidesCta })).toHaveAttribute(
          'href',
          `${prefix}/guides`
        );
        expect(within(related).getAllByRole('link')).toHaveLength(copy.related.length + 1);

        const cities = screen.getByRole('navigation', { name: labels.citiesTitle });
        expect(within(cities).getAllByRole('link')).toHaveLength(CITY_HUBS.length);
        for (const hub of CITY_HUBS) {
          expect(
            within(cities).getByRole('link', { name: CITY_HUB_COPY[hub.slug][lang].cityLabel })
          ).toHaveAttribute('href', `${prefix}${cityHubPath(hub.slug)}`);
        }

        const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        for (const inline of GUIDE_INLINE_LINKS[slug][lang]) {
          const matches = within(article).getAllByRole('link', {
            name: new RegExp(escape(inline.phrase), 'i'),
          });
          expect(matches.length).toBeGreaterThan(0);
          for (const match of matches) {
            expect(match).toHaveAttribute('href', `${prefix}${inline.href}`);
          }
        }
        const feedLinks = screen
          .getAllByRole('link')
          .filter((link) => link.getAttribute('type') === 'application/atom+xml');
        const feedHrefs = feedLinks.map((link) => link.getAttribute('href'));
        expect(feedHrefs).toContain(eventFeedPath(lang));
        const cityHub = CITY_HUBS.find((hub) => CITY_GUIDE[hub.slug] === slug);
        if (cityHub) {
          expect(feedHrefs).toContain(eventFeedPath(lang, cityHub.slug));
          expect(feedLinks.some((link) => link.textContent?.includes(CITY_FEED_LINK_LABEL[lang]))).toBe(
            true
          );
        } else {
          expect(feedHrefs).toHaveLength(1);
        }
        expect(feedLinks.some((link) => link.textContent === EVENT_FEED_LINK_LABEL[lang])).toBe(true);

        const shareLabels = GUIDE_SHARE_LABELS[lang];
        const share = screen.getByRole('region', { name: shareLabels.title });
        expect(within(share).getByText(guideShareUrl(slug, lang))).toBeInTheDocument();
        expect(share.querySelector(`p[lang="${lang}"]`)?.textContent).toBe(
          guideShareCaptions(slug)[lang]
        );
        expect(
          within(share).getByRole('link', { name: shareLabels.channels.telegram })
        ).toHaveAttribute('href', guideShareTargets(slug, lang).telegram);

        const graph = graphOf(view.container)['@graph'];
        expect(graph.map((node) => node['@type'])).toEqual([
          'Organization',
          'Article',
          'BreadcrumbList',
        ]);
        // The visible breadcrumb and the BreadcrumbList item use one label.
        const crumbs = graph[2].itemListElement as Array<{ name: string }>;
        expect(crumbs[2].name).toBe(copy.heading);
        view.unmount();
      }
    }
  }, 30_000);
});

describe('guide pages', () => {
  it('serves the Persian index and guides with localized metadata and JSON-LD', async () => {
    expect(persianGuidesMetadata).toEqual(guidesIndexMetadata('fa'));
    const view = render(<PersianGuidesPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: GUIDES_INDEX_COPY.fa.heading })
    ).toBeInTheDocument();
    expect(graphOf(view.container)['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'CollectionPage',
      'ItemList',
      'BreadcrumbList',
    ]);
    view.unmount();

    const meta = await persianGuideMetadata({ params: Promise.resolve({ slug: 'fika-planning' }) });
    expect(meta).toEqual(guideMetadata('fika-planning', 'fa'));
    expect(
      await persianGuideMetadata({ params: Promise.resolve({ slug: 'paris' }) })
    ).toBe(NOT_FOUND_METADATA);

    const element = await PersianGuidePage({
      params: Promise.resolve({ slug: 'fika-planning' }),
    });
    const guideView = render(element);
    expect(
      screen.getByRole('heading', { level: 1, name: GUIDE_COPY['fika-planning'].fa.heading })
    ).toBeInTheDocument();
    expect(graphOf(guideView.container)['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'Article',
      'BreadcrumbList',
    ]);
    guideView.unmount();

    await expect(
      PersianGuidePage({ params: Promise.resolve({ slug: 'paris' }) })
    ).resolves.toBeUndefined();
    expect(notFound).toHaveBeenCalled();
  });

  it('serves localized sv/en guide indexes with metadata and 404 branches', async () => {
    expect(await localeGuidesMetadata({ params: Promise.resolve({ locale: 'sv' }) })).toEqual(
      guidesIndexMetadata('sv')
    );
    expect(await localeGuidesMetadata({ params: Promise.resolve({ locale: 'en' }) })).toEqual(
      guidesIndexMetadata('en')
    );
    expect(await localeGuidesMetadata({ params: Promise.resolve({ locale: 'de' }) })).toBe(
      NOT_FOUND_METADATA
    );

    const element = await LocalizedGuidesPage({ params: Promise.resolve({ locale: 'en' }) });
    const view = render(element);
    expect(
      screen.getByRole('heading', { level: 1, name: GUIDES_INDEX_COPY.en.heading })
    ).toBeInTheDocument();
    expect(graphOf(view.container)['@graph'][1]['@type']).toBe('CollectionPage');
    view.unmount();

    await expect(
      LocalizedGuidesPage({ params: Promise.resolve({ locale: 'de' }) })
    ).resolves.toBeUndefined();
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it('serves localized guide articles and calls notFound() for bad locales or slugs', async () => {
    expect(
      await localeGuideMetadata({
        params: Promise.resolve({ locale: 'sv', slug: 'student-life-sweden' }),
      })
    ).toEqual(guideMetadata('student-life-sweden', 'sv'));
    expect(
      await localeGuideMetadata({
        params: Promise.resolve({ locale: 'en', slug: 'host-a-safe-meetup' }),
      })
    ).toEqual(guideMetadata('host-a-safe-meetup', 'en'));
    expect(
      await localeGuideMetadata({
        params: Promise.resolve({ locale: 'de', slug: 'fika-planning' }),
      })
    ).toBe(NOT_FOUND_METADATA);
    expect(
      await localeGuideMetadata({ params: Promise.resolve({ locale: 'sv', slug: 'paris' }) })
    ).toBe(NOT_FOUND_METADATA);

    const element = await LocalizedGuidePage({
      params: Promise.resolve({ locale: 'en', slug: 'host-a-safe-meetup' }),
    });
    const view = render(element);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: GUIDE_COPY['host-a-safe-meetup'].en.heading,
      })
    ).toBeInTheDocument();
    expect(graphOf(view.container)['@graph'][1]['@type']).toBe('Article');
    view.unmount();

    await expect(
      LocalizedGuidePage({ params: Promise.resolve({ locale: 'de', slug: 'fika-planning' }) })
    ).resolves.toBeUndefined();
    expect(notFound).toHaveBeenCalledTimes(1);

    await expect(
      LocalizedGuidePage({ params: Promise.resolve({ locale: 'sv', slug: 'paris' }) })
    ).resolves.toBeUndefined();
    expect(notFound).toHaveBeenCalledTimes(2);
  });
});

describe('guide links in site chrome', () => {
  it.each([
    ['fa', '', 'راهنماها'],
    ['sv', '/sv', 'Guider'],
    ['en', '/en', 'Guides'],
  ] as const)('links the guides index from the %s footer', (lang, prefix, label) => {
    const view = render(<Footer lang={lang} />);
    const nav = screen.getByRole('navigation', { name: DICTIONARY[lang].footerNavigation });
    expect(within(nav).getByRole('link', { name: label })).toHaveAttribute(
      'href',
      `${prefix}/guides`
    );
    view.unmount();
  });

  it.each(LANGUAGES)('links all guides and the Uppsala guide from the %s Uppsala hub', (lang) => {
    const hub = CITY_HUBS.find((item) => item.slug === 'uppsala')!;
    const labels = GUIDE_PAGE_LABELS[lang];
    const prefix = prefixOf(lang);
    const view = render(<CityPageView hub={hub} events={[]} lang={lang} />);
    const nav = screen.getByRole('navigation', { name: labels.guides });
    expect(within(nav).getByRole('heading', { level: 2, name: labels.guides })).toBeInTheDocument();
    for (const slug of GUIDE_SLUGS) {
      expect(
        within(nav).getByRole('link', { name: GUIDE_COPY[slug][lang].metaTitle })
      ).toHaveAttribute('href', `${prefix}${guidePath(slug)}`);
    }
    expect(within(nav).getAllByRole('link')).toHaveLength(GUIDE_SLUGS.length);

    const guideSection = screen
      .getByRole('heading', { level: 2, name: CITY_HUB_COPY.uppsala[lang].guideTitle })
      .closest('section') as HTMLElement;
    expect(
      within(guideSection).getByRole('link', {
        name: GUIDE_COPY['iranian-events-uppsala'][lang].metaTitle,
      })
    ).toHaveAttribute('href', `${prefix}${guidePath('iranian-events-uppsala')}`);
    expect(GUIDE_COPY['student-life-sweden'][lang].related.map((link) => link.href)).toContain(
      '/guides/iranian-events-uppsala'
    );
    view.unmount();
  });
});
