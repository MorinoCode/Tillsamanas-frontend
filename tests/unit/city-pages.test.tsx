import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notFound } from 'next/navigation';
import PersianCityPage, {
  generateMetadata as persianCityMetadata,
} from '@/app/(fa)/cities/[slug]/page';
import LocalizedCityPage, {
  generateMetadata as localeCityMetadata,
} from '@/app/[locale]/cities/[slug]/page';
import { CityPageView } from '@/components/app/pages/CityPageView';
import { Footer } from '@/components/Footer';
import {
  CITY_HUBS,
  SWEDISH_CITIES,
  cityHubBySlug,
  cityHubForCity,
  cityHubPath,
  isCityHubPath,
} from '@/lib/cities';
import {
  CITY_HUB_COPY,
  CITY_PAGE_LABELS,
  cityHubCardImage,
  cityHubMetadata,
  cityPageGraph,
  cityUpcomingEvents,
} from '@/lib/cityPages';
import { cityShareCaptions, cityShareTargets, cityShareUrl } from '@/lib/contentShare';
import { CITY_FEED_LINK_LABEL, eventFeedPath } from '@/lib/eventFeed';
import { eventsFilterHref } from '@/lib/eventFilters';
import { CITY_SHARE_LABELS } from '@/lib/eventShare';
import { CITY_GUIDE } from '@/lib/eventBrowse';
import { EVENT_CRUMB_LABELS } from '@/lib/eventPages';
import { GUIDE_COPY } from '@/lib/guideCopy';
import { guidePath } from '@/lib/guides';
import { LANGUAGES } from '@/lib/routes';
import { NOT_FOUND_METADATA, alternateOgLocales } from '@/lib/siteMetadata';
import { SCHEMA_LANGUAGE } from '@/lib/structuredData';
import type { EventItem } from '@/lib/types';
import { makeEvent } from './support/harness';

const SITE = 'https://tillsamanas.test';
const NOW = Date.parse('2026-12-22T10:00:00.000Z');

const serverApi = vi.hoisted(() => ({ getSitemapEvents: vi.fn() }));
vi.mock('@/lib/serverApi', () => serverApi);

function cityEvent(overrides: Partial<EventItem> = {}): EventItem {
  return makeEvent({
    id: 'evt-sthlm',
    title: 'Stockholm Fika',
    city: 'Stockholm',
    venue: 'Södermalm',
    startsAt: '2027-06-25T17:00:00.000Z',
    endsAt: null,
    description: 'Warm Persian fika in Södermalm.',
    ...overrides,
  });
}

describe('city hub config', () => {
  it('covers the four planned cities and builds their localized paths', () => {
    expect(CITY_HUBS.map((hub) => hub.slug)).toEqual([
      'stockholm',
      'goteborg',
      'malmo',
      'uppsala',
    ]);
    expect(CITY_HUBS.map((hub) => hub.city)).toEqual([
      'Stockholm',
      'Göteborg',
      'Malmö',
      'Uppsala',
    ]);
    for (const hub of CITY_HUBS) {
      expect(SWEDISH_CITIES as readonly string[]).toContain(hub.city);
      expect(cityHubPath(hub.slug)).toBe(`/cities/${hub.slug}`);
    }
    expect(cityHubBySlug('malmo')?.city).toBe('Malmö');
    expect(cityHubBySlug('paris')).toBeUndefined();
    expect(cityHubForCity('Uppsala')?.slug).toBe('uppsala');
    expect(cityHubForCity('Lund')).toBeUndefined();
    expect(isCityHubPath('/cities/stockholm')).toBe(true);
    expect(isCityHubPath('/cities/goteborg')).toBe(true);
    expect(isCityHubPath('/cities/malmo')).toBe(true);
    expect(isCityHubPath('/cities/uppsala')).toBe(true);
    expect(isCityHubPath('/cities/paris')).toBe(false);
    expect(isCityHubPath('/cities/stockholm/extra')).toBe(false);
    expect(isCityHubPath('/events')).toBe(false);
    expect(isCityHubPath('/cities')).toBe(false);
  });
});

describe('city hub copy', () => {
  it('gives every city substantive, unique copy in all three languages', () => {
    for (const lang of LANGUAGES) {
      const seen = {
        metaTitle: new Set<string>(),
        metaDescription: new Set<string>(),
        intro: new Set<string>(),
        guide: new Set<string>(),
      };

      for (const hub of CITY_HUBS) {
        const copy = CITY_HUB_COPY[hub.slug][lang];
        expect(copy.cityLabel.length).toBeGreaterThan(2);
        expect(copy.metaTitle.length).toBeGreaterThan(15);
        expect(copy.metaTitle.length).toBeLessThanOrEqual(65);
        expect(copy.metaDescription.length).toBeGreaterThan(80);
        expect(copy.metaDescription.length).toBeLessThanOrEqual(170);
        // English uses the common exonym Gothenburg; everything else uses
        // the Swedish city name shown in breadcrumbs and hub links.
        const cityName = lang === 'en' && hub.slug === 'goteborg' ? 'Gothenburg' : copy.cityLabel;
        expect(copy.heading).toContain(cityName);
        expect(copy.eyebrow).toContain(cityName);
        expect(copy.intro).toHaveLength(2);
        for (const paragraph of copy.intro) {
          expect(paragraph.length).toBeGreaterThan(80);
        }
        expect(copy.guide).toHaveLength(3);
        for (const section of copy.guide) {
          expect(section.title.length).toBeGreaterThan(5);
          expect(section.body.length).toBeGreaterThan(80);
        }
        expect(copy.eventsTitle).toContain(cityName);
        expect(copy.eventsEmpty).toContain(cityName);
        expect(copy.eventsEmptyNote.length).toBeGreaterThan(60);
        expect(copy.guideTitle).toContain(cityName);
        expect(copy.otherCitiesTitle.length).toBeGreaterThan(5);
        expect(copy.allEventsCta.length).toBeGreaterThan(5);
        expect(copy.hostCta.length).toBeGreaterThan(5);

        seen.metaTitle.add(copy.metaTitle);
        seen.metaDescription.add(copy.metaDescription);
        seen.intro.add(copy.intro.join(' '));
        seen.guide.add(copy.guide.map((section) => `${section.title} ${section.body}`).join(' '));
      }

      // No thin duplicates: every city has its own title, description, intro
      // and practical guide in every language.
      for (const set of Object.values(seen)) {
        expect(set.size).toBe(CITY_HUBS.length);
      }
    }
  });

  it('labels the shared city view in every language', () => {
    for (const lang of LANGUAGES) {
      const labels = CITY_PAGE_LABELS[lang];
      expect(labels.breadcrumb.length).toBeGreaterThan(3);
      expect(labels.viewEvent.length).toBeGreaterThan(3);
      expect(labels.eventsAside.length).toBeGreaterThan(3);
      expect(labels.guideAside.length).toBeGreaterThan(3);
    }
  });
});

describe('cityHubMetadata', () => {
  it.each([
    ['fa', 'Stockholm', 'fa_IR', '/cities/stockholm', '/cities/stockholm'],
    ['sv', 'Stockholm', 'sv_SE', '/sv/cities/stockholm', '/cities/stockholm'],
    ['en', 'Göteborg', 'en_US', '/en/cities/goteborg', '/cities/goteborg'],
    ['sv', 'Malmö', 'sv_SE', '/sv/cities/malmo', '/cities/malmo'],
    ['en', 'Uppsala', 'en_US', '/en/cities/uppsala', '/cities/uppsala'],
  ] as const)(
    'builds localized metadata for %s %s',
    (lang, city, locale, canonical, unprefixed) => {
      const hub = CITY_HUBS.find((item) => item.city === city)!;
      const copy = CITY_HUB_COPY[hub.slug][lang];
      const meta = cityHubMetadata(hub, lang);
      const title = `${copy.metaTitle} | Tillsamanas`;

      expect(meta.title).toBe(title);
      expect(meta.description).toBe(copy.metaDescription);
      expect(meta.alternates).toEqual({
        canonical,
        languages: {
          fa: unprefixed,
          sv: `/sv${unprefixed}`,
          en: `/en${unprefixed}`,
          'x-default': unprefixed,
        },
        types: {
          'application/atom+xml': [
            { url: eventFeedPath(lang, hub.slug), title: CITY_FEED_LINK_LABEL[lang] },
          ],
        },
      });
      expect(meta.openGraph).toEqual({
        type: 'website',
        siteName: 'Tillsamanas',
        locale,
        alternateLocale: alternateOgLocales(lang),
        url: canonical,
        title,
        description: copy.metaDescription,
        images: [cityHubCardImage(hub, lang)],
      });
      expect(meta.twitter).toEqual({
        card: 'summary_large_image',
        title,
        description: copy.metaDescription,
        images: [cityHubCardImage(hub, lang)],
      });
    }
  );

  it('gives the four hubs distinct titles and descriptions in each language', () => {
    for (const lang of LANGUAGES) {
      const metas = CITY_HUBS.map((hub) => cityHubMetadata(hub, lang));
      expect(new Set(metas.map((meta) => meta.title)).size).toBe(4);
      expect(new Set(metas.map((meta) => meta.description)).size).toBe(4);
    }
    expect(NOT_FOUND_METADATA).toEqual({
      title: '404 | Tillsamanas',
      robots: { index: false, follow: false },
    });
  });
});

describe('cityUpcomingEvents', () => {
  it('keeps only upcoming public events in the city, soonest first', () => {
    const events: EventItem[] = [
      cityEvent({ id: 'later', startsAt: '2026-12-28T17:00:00.000Z' }),
      cityEvent({ id: 'sooner', startsAt: '2026-12-24T17:00:00.000Z' }),
      cityEvent({ id: 'spaces', city: '  stockholm ', startsAt: '2026-12-26T17:00:00.000Z' }),
      cityEvent({ id: 'other-city', city: 'Göteborg' }),
      cityEvent({ id: 'demo', isDemo: true }),
      cityEvent({ id: 'invite', joinPolicy: 'INVITE_ONLY' }),
      cityEvent({ id: 'cancelled', cancelledAt: '2026-12-21T08:00:00.000Z' }),
      cityEvent({ id: 'ended', startsAt: '2026-12-21T10:00:00.000Z', endsAt: null }),
      cityEvent({ id: 'untitled', title: '   ' }),
      cityEvent({ id: 'no-city', city: '   ' }),
    ];

    const result = cityUpcomingEvents(events, 'Stockholm', NOW);
    expect(result.map((event) => event.id)).toEqual(['sooner', 'spaces', 'later']);
    expect(cityUpcomingEvents(events, 'Uppsala', NOW)).toEqual([]);
    expect(cityUpcomingEvents(events, ' Malmö ', NOW)).toEqual([]);
  });

  it('uses the current clock when none is supplied', () => {
    const events = [
      cityEvent({ id: 'past', startsAt: '2000-01-01T10:00:00.000Z', endsAt: null }),
      cityEvent({ id: 'future', startsAt: '2999-01-01T10:00:00.000Z', endsAt: null }),
    ];
    expect(cityUpcomingEvents(events, 'Stockholm').map((event) => event.id)).toEqual(['future']);
  });
});

describe('cityPageGraph', () => {
  it('emits an ItemList of the city events plus the localized breadcrumb trail', () => {
    const hub = cityHubBySlug('stockholm')!;
    const events = [
      cityEvent({ id: 'evt-2', title: 'Fika walk', startsAt: '2027-06-26T13:00:00.000Z' }),
      cityEvent({ id: 'gbg', title: 'Wrong city', city: 'Göteborg' }),
      cityEvent({ id: 'demo', title: 'Demo row', isDemo: true }),
      cityEvent({ id: 'evt-1', title: 'Yalda Night', priceSEK: 120, isFree: false }),
    ];
    const graph = cityPageGraph(hub, events, 'en', NOW) as {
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
    const [, page, list, breadcrumbs] = graph['@graph'];
    const copy = CITY_HUB_COPY.stockholm.en;
    expect(page).toEqual({
      '@type': 'CollectionPage',
      '@id': `${SITE}/en/cities/stockholm#webpage`,
      url: `${SITE}/en/cities/stockholm`,
      name: copy.heading,
      description: copy.metaDescription,
      inLanguage: SCHEMA_LANGUAGE.en,
      publisher: { '@id': `${SITE}/#organization` },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: `${SITE}/og/cities/stockholm/en`,
        width: 1200,
        height: 630,
      },
    });
    expect(list).toMatchObject({
      '@type': 'ItemList',
      '@id': `${SITE}/en/cities/stockholm#events`,
      name: 'Upcoming events in Stockholm',
      url: `${SITE}/en/cities/stockholm`,
      numberOfItems: 2,
    });
    const items = list.itemListElement as Array<{ position: number; item: Record<string, unknown> }>;
    expect(items.map((entry) => entry.position)).toEqual([1, 2]);
    // The graph owns the same city filter and ordering as the visible list.
    expect(items.map((entry) => entry.item.url)).toEqual([
      `${SITE}/en/events/evt-1`,
      `${SITE}/en/events/evt-2`,
    ]);
    expect(items[0].item.name).toBe('Yalda Night');
    expect(breadcrumbs).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/en` },
        { '@type': 'ListItem', position: 2, name: 'Events', item: `${SITE}/en/events` },
        { '@type': 'ListItem', position: 3, name: 'Stockholm', item: `${SITE}/en/cities/stockholm` },
      ],
    });
  });

  it('keeps only the breadcrumb when there are no listed events', () => {
    const hub = cityHubBySlug('goteborg')!;
    const graph = cityPageGraph(
      hub,
      [cityEvent({ id: 'demo', city: 'Göteborg', isDemo: true })],
      'sv',
      NOW
    ) as { '@graph': Array<Record<string, unknown>> };

    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'CollectionPage',
      'BreadcrumbList',
    ]);
    expect(graph['@graph'][1]).not.toHaveProperty('mainEntity');
    expect(graph['@graph'][2]).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Hem', item: `${SITE}/sv` },
        { '@type': 'ListItem', position: 2, name: 'Evenemang', item: `${SITE}/sv/events` },
        { '@type': 'ListItem', position: 3, name: 'Göteborg', item: `${SITE}/sv/cities/goteborg` },
      ],
    });
  });

  it('localizes the Persian graph and uses the current clock by default', () => {
    const hub = cityHubBySlug('uppsala')!;
    const future = cityEvent({
      id: 'evt-future',
      city: 'Uppsala',
      startsAt: '2999-01-01T10:00:00.000Z',
      endsAt: null,
    });
    const graph = cityPageGraph(hub, [future], 'fa') as {
      '@graph': Array<Record<string, unknown>>;
    };

    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'CollectionPage',
      'ItemList',
      'BreadcrumbList',
    ]);
    const list = graph['@graph'][2];
    expect(list.url).toBe(`${SITE}/cities/uppsala`);
    expect(list.name).toBe('ایونت‌های پیش رو در اوپسالا');
    const items = list.itemListElement as Array<{ item: Record<string, unknown> }>;
    expect(items[0].item.url).toBe(`${SITE}/events/evt-future`);
    const breadcrumbs = graph['@graph'][3] as {
      itemListElement: Array<{ name: string; item: string }>;
    };
    expect(breadcrumbs.itemListElement.map((item) => item.name)).toEqual([
      'خانه',
      'ایونت‌ها',
      'اوپسالا',
    ]);
  });
});

describe('CityPageView', () => {
  it('renders the city intro, events, guide and internal links for every city and language', () => {
    for (const lang of LANGUAGES) {
      for (const hub of CITY_HUBS) {
        const copy = CITY_HUB_COPY[hub.slug][lang];
        const labels = CITY_PAGE_LABELS[lang];
        const view = render(
          <CityPageView hub={hub} events={[cityEvent({ city: hub.city })]} lang={lang} />
        );

        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
        expect(screen.getByRole('heading', { level: 1, name: copy.heading })).toBeInTheDocument();
        expect(screen.getByText(copy.eyebrow)).toBeInTheDocument();
        for (const paragraph of copy.intro) {
          expect(screen.getByText(paragraph)).toBeInTheDocument();
        }

        const breadcrumb = screen.getByRole('navigation', { name: labels.breadcrumb });
        const prefix = lang === 'fa' ? '' : `/${lang}`;
        expect(
          within(breadcrumb).getByRole('link', { name: EVENT_CRUMB_LABELS[lang].home })
        ).toHaveAttribute('href', prefix || '/');
        expect(
          within(breadcrumb).getByRole('link', { name: EVENT_CRUMB_LABELS[lang].events })
        ).toHaveAttribute('href', `${prefix}/events`);
        expect(within(breadcrumb).getByText(copy.cityLabel)).toHaveAttribute('aria-current', 'page');

        expect(screen.getByRole('heading', { level: 2, name: copy.eventsTitle })).toBeInTheDocument();
        expect(screen.getByText(labels.eventsAside)).toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 2, name: copy.guideTitle })).toBeInTheDocument();
        expect(screen.getByText(labels.guideAside)).toBeInTheDocument();
        for (const section of copy.guide) {
          expect(screen.getByRole('heading', { level: 3, name: section.title })).toBeInTheDocument();
          expect(screen.getByText(section.body)).toBeInTheDocument();
        }
        const cityGuide = CITY_GUIDE[hub.slug];
        const guideSection = screen
          .getByRole('heading', { level: 2, name: copy.guideTitle })
          .closest('section') as HTMLElement;
        expect(
          within(guideSection).getByRole('link', {
            name: GUIDE_COPY[cityGuide][lang].metaTitle,
          })
        ).toHaveAttribute('href', `${prefix}${guidePath(cityGuide)}`);

        // Header CTAs point to the filtered events list, all events and sign-up.
        const filterLink = screen.getByRole('link', { name: labels.filterCta });
        expect(filterLink).toHaveAttribute(
          'href',
          eventsFilterHref(lang, { city: hub.city })
        );
        const allEventsLinks = screen.getAllByRole('link', { name: copy.allEventsCta });
        expect(allEventsLinks[0]).toHaveAttribute('href', `${prefix}/events`);
        const hostLinks = screen.getAllByRole('link', { name: copy.hostCta });
        expect(hostLinks[0]).toHaveAttribute('href', `${prefix}/auth/register`);
        const feedLink = screen.getByRole('link', { name: CITY_FEED_LINK_LABEL[lang] });
        expect(feedLink).toHaveAttribute('href', eventFeedPath(lang, hub.slug));
        expect(feedLink).toHaveAttribute('type', 'application/atom+xml');

        const shareLabels = CITY_SHARE_LABELS[lang];
        const share = screen.getByRole('region', { name: shareLabels.title });
        expect(within(share).getByText(cityShareUrl(hub.slug, lang))).toBeInTheDocument();
        expect(share.querySelector(`p[lang="${lang}"]`)?.textContent).toBe(
          cityShareCaptions(hub.slug)[lang]
        );
        expect(
          within(share).getByRole('link', { name: shareLabels.channels.whatsapp })
        ).toHaveAttribute('href', cityShareTargets(hub.slug, lang).whatsapp);

        // Other city hubs link to the same language.
        const others = screen.getByRole('navigation', { name: copy.otherCitiesTitle });
        const otherLinks = within(others).getAllByRole('link');
        expect(otherLinks).toHaveLength(3);
        for (const other of CITY_HUBS.filter((item) => item.slug !== hub.slug)) {
          expect(
            within(others).getByRole('link', {
              name: CITY_HUB_COPY[other.slug][lang].cityLabel,
            })
          ).toHaveAttribute('href', `${prefix}${cityHubPath(other.slug)}`);
        }

        view.unmount();
      }
    }
  });

  it('renders real event cards with links, facts and branch-free fallbacks', () => {
    const hub = cityHubBySlug('stockholm')!;
    const events = [
      cityEvent({
        id: 'paid',
        title: 'Yalda Night',
        priceSEK: 120,
        isFree: false,
        imageUrl: '/assets/images/launch/launch-02.jpg',
        description: '  Line one\nLine two  ',
        category: 'CULTURE',
      }),
      cityEvent({
        id: 'bare',
        title: 'Bare meetup',
        priceSEK: 0,
        isFree: true,
        imageUrl: '  ',
        description: '   ',
        category: '',
      }),
    ];
    const view = render(<CityPageView hub={hub} events={events} lang="en" />);

    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(2);
    expect(screen.queryByText(CITY_HUB_COPY.stockholm.en.eventsEmpty)).toBeNull();

    const paid = within(articles[0]);
    expect(paid.getByRole('heading', { level: 3, name: 'Yalda Night' })).toBeInTheDocument();
    expect(paid.getAllByRole('link', { name: /Yalda Night|View event/ })[0]).toHaveAttribute(
      'href',
      '/en/events/paid'
    );
    expect(paid.getByRole('link', { name: 'View event' })).toHaveAttribute('href', '/en/events/paid');
    expect(paid.getByText('Culture & Art')).toBeInTheDocument();
    expect(paid.getByText('Line one Line two')).toBeInTheDocument();
    expect(paid.getByText('120 kr')).toBeInTheDocument();
    expect(paid.getByText('Södermalm, Stockholm')).toBeInTheDocument();
    expect(paid.getByAltText('Yalda Night — Södermalm, Stockholm')).toBeInTheDocument();

    const bare = within(articles[1]);
    expect(bare.getByRole('heading', { level: 3, name: 'Bare meetup' })).toBeInTheDocument();
    expect(bare.getByText('Free')).toBeInTheDocument();
    expect(bare.queryByRole('img')).toBeNull();
    expect(bare.queryByText('Culture & Art')).toBeNull();
    view.unmount();
  });

  it('shows an honest empty state with hosting and all-events links', () => {
    const hub = cityHubBySlug('uppsala')!;
    const copy = CITY_HUB_COPY.uppsala.sv;
    const view = render(<CityPageView hub={hub} events={[]} lang="sv" />);

    expect(screen.getByRole('heading', { level: 2, name: copy.eventsTitle })).toBeInTheDocument();
    expect(screen.getByText(copy.eventsEmpty)).toBeInTheDocument();
    expect(screen.getByText(copy.eventsEmptyNote)).toBeInTheDocument();
    expect(screen.queryByRole('article')).toBeNull();
    const hostLinks = screen.getAllByRole('link', { name: copy.hostCta });
    expect(hostLinks.every((link) => link.getAttribute('href') === '/sv/auth/register')).toBe(true);
    const allLinks = screen.getAllByRole('link', { name: copy.allEventsCta });
    expect(allLinks.every((link) => link.getAttribute('href') === '/sv/events')).toBe(true);
    view.unmount();
  });
});

describe('city hub pages', () => {
  beforeEach(() => {
    serverApi.getSitemapEvents.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds Persian metadata, or the 404 metadata for an unknown city', async () => {
    const meta = await persianCityMetadata({ params: Promise.resolve({ slug: 'stockholm' }) });
    expect(meta.title).toBe('دورهمی و ایونت ایرانیان استکهلم | Tillsamanas');
    expect(meta.alternates).toEqual(
      expect.objectContaining({ canonical: '/cities/stockholm' })
    );
    expect(
      await persianCityMetadata({ params: Promise.resolve({ slug: 'paris' }) })
    ).toBe(NOT_FOUND_METADATA);
  });

  it('renders the Persian hub with only its public events and localized JSON-LD', async () => {
    serverApi.getSitemapEvents.mockResolvedValue([
      cityEvent({ id: 'sthlm-a', title: 'شب شعر استکهلم' }),
      cityEvent({ id: 'sthlm-b', title: 'Demo row', isDemo: true }),
      cityEvent({ id: 'gbg', title: 'Fika i Göteborg', city: 'Göteborg' }),
    ]);
    const element = await PersianCityPage({ params: Promise.resolve({ slug: 'stockholm' }) });
    const view = render(element);

    expect(
      screen.getByRole('heading', { level: 1, name: CITY_HUB_COPY.stockholm.fa.heading })
    ).toBeInTheDocument();
    expect(screen.getByText('شب شعر استکهلم')).toBeInTheDocument();
    expect(screen.queryByText('Demo row')).toBeNull();
    expect(screen.queryByText('Fika i Göteborg')).toBeNull();

    // Only the one eligible Stockholm event is on the page and in the graph.
    const script = view.container.querySelector('script[type="application/ld+json"]');
    const graph = JSON.parse(script?.textContent ?? '{}') as {
      '@graph': Array<Record<string, unknown>>;
    };
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'CollectionPage',
      'ItemList',
      'BreadcrumbList',
    ]);
    expect(graph['@graph'][2]).toMatchObject({
      url: `${SITE}/cities/stockholm`,
      numberOfItems: 1,
      itemListElement: [
        expect.objectContaining({
          position: 1,
          item: expect.objectContaining({ url: `${SITE}/events/sthlm-a` }),
        }),
      ],
    });
    expect(JSON.stringify(graph)).not.toContain('sthlm-b');
    expect(JSON.stringify(graph)).not.toContain('gbg');
    view.unmount();
  });

  it('calls notFound() for an unknown Persian city without fetching the feed', async () => {
    await expect(
      PersianCityPage({ params: Promise.resolve({ slug: 'paris' }) })
    ).resolves.toBeUndefined();
    expect(notFound).toHaveBeenCalled();
    expect(serverApi.getSitemapEvents).not.toHaveBeenCalled();
  });

  it('builds localized metadata for sv/en and the 404 metadata for bad input', async () => {
    const sv = await localeCityMetadata({ params: Promise.resolve({ locale: 'sv', slug: 'malmo' }) });
    expect(sv.alternates).toEqual(
      expect.objectContaining({ canonical: '/sv/cities/malmo' })
    );
    const en = await localeCityMetadata({ params: Promise.resolve({ locale: 'en', slug: 'uppsala' }) });
    expect(en.title).toBe('Iranian events and meetups in Uppsala | Tillsamanas');
    expect(en.alternates).toEqual(
      expect.objectContaining({ canonical: '/en/cities/uppsala' })
    );
    expect(
      await localeCityMetadata({ params: Promise.resolve({ locale: 'sv', slug: 'paris' }) })
    ).toBe(NOT_FOUND_METADATA);
    expect(
      await localeCityMetadata({ params: Promise.resolve({ locale: 'de', slug: 'stockholm' }) })
    ).toBe(NOT_FOUND_METADATA);
  });

  it('renders the localized hub with real event links and English JSON-LD', async () => {
    serverApi.getSitemapEvents.mockResolvedValue([
      cityEvent({ id: 'uppsala-1', title: 'Uppsala Fika', city: 'Uppsala' }),
      cityEvent({ id: 'stockholm-1', title: 'Stockholm Walk', city: 'Stockholm' }),
    ]);
    const element = await LocalizedCityPage({
      params: Promise.resolve({ locale: 'en', slug: 'uppsala' }),
    });
    const view = render(element);

    expect(
      screen.getByRole('heading', { level: 1, name: CITY_HUB_COPY.uppsala.en.heading })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Uppsala Fika' })).toHaveAttribute(
      'href',
      '/en/events/uppsala-1'
    );
    expect(screen.queryByText('Stockholm Walk')).toBeNull();
    const script = view.container.querySelector('script[type="application/ld+json"]');
    expect(script?.textContent).toContain(`"url":"${SITE}/en/cities/uppsala"`);
    expect(script?.textContent).toContain('"name":"Uppsala"');
    expect(script?.textContent).toContain(`${SITE}/en/events/uppsala-1`);
    view.unmount();
  });

  it('renders the Swedish hub and calls notFound() for unsupported locales or slugs', async () => {
    serverApi.getSitemapEvents.mockResolvedValue([]);
    const element = await LocalizedCityPage({
      params: Promise.resolve({ locale: 'sv', slug: 'goteborg' }),
    });
    const view = render(element);
    expect(
      screen.getByRole('heading', { level: 1, name: CITY_HUB_COPY.goteborg.sv.heading })
    ).toBeInTheDocument();
    expect(screen.getByText(CITY_HUB_COPY.goteborg.sv.eventsEmpty)).toBeInTheDocument();
    view.unmount();

    serverApi.getSitemapEvents.mockClear();
    await expect(
      LocalizedCityPage({ params: Promise.resolve({ locale: 'de', slug: 'stockholm' }) })
    ).resolves.toBeUndefined();
    expect(serverApi.getSitemapEvents).not.toHaveBeenCalled();

    await expect(
      LocalizedCityPage({ params: Promise.resolve({ locale: 'sv', slug: 'paris' }) })
    ).resolves.toBeUndefined();
    expect(serverApi.getSitemapEvents).not.toHaveBeenCalled();
    expect(notFound).toHaveBeenCalledTimes(2);
  });
});

describe('footer city hub links', () => {
  it.each([
    ['fa', '', 'شهرها'],
    ['sv', '/sv', 'Städer'],
    ['en', '/en', 'Cities'],
  ] as const)('links all four city hubs in the %s footer', (lang, prefix, label) => {
    const view = render(<Footer lang={lang} />);
    const nav = screen.getByRole('navigation', { name: label });
    for (const hub of CITY_HUBS) {
      expect(within(nav).getByRole('link', { name: hub.city })).toHaveAttribute(
        'href',
        `${prefix}${cityHubPath(hub.slug)}`
      );
    }
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
    view.unmount();
  });
});
