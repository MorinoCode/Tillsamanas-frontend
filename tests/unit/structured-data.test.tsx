import * as React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { JsonLd, serializeJsonLd } from '@/components/JsonLd';
import { eventPageGraph, eventsItemList, siteGraph } from '@/lib/structuredData';
import type { EventItem } from '@/lib/types';

const SITE = 'https://tillsamanas.test';
const NOW = Date.parse('2026-12-22T10:00:00.000Z');

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    title: 'Yalda Night',
    category: 'CULTURE',
    startsAt: '2026-12-25T17:00:00.000Z',
    endsAt: '2026-12-25T21:00:00.000Z',
    city: 'Stockholm',
    venue: 'Folkets Hus',
    joinPolicy: 'OPEN',
    priceSEK: 120,
    isFree: false,
    imageUrl: '/assets/images/launch/launch-02.jpg',
    description: '  Persian poetry and fika.  ',
    isGoing: false,
    attendeeCount: 12,
    isDemo: false,
    hostName: 'Sara',
    ...overrides,
  };
}

interface ListShape {
  '@context': string;
  '@type': string;
  name: string;
  url: string;
  numberOfItems: number;
  itemListElement: Array<{ '@type': string; position: number; item: Record<string, unknown> }>;
}

describe('siteGraph', () => {
  it.each([
    ['fa', 'fa'],
    ['sv', 'sv-SE'],
    ['en', 'en'],
  ] as const)('links the Organization and WebSite for %s', (lang, inLanguage) => {
    const graph = siteGraph(lang) as {
      '@context': string;
      '@graph': Array<Record<string, unknown>>;
    };

    expect(graph['@context']).toBe('https://schema.org');
    expect(graph['@graph']).toHaveLength(2);

    const [organization, website] = graph['@graph'];
    expect(organization).toMatchObject({
      '@type': 'Organization',
      '@id': `${SITE}/#organization`,
      name: 'Tillsamanas',
      legalName: 'Tillsamanas AB',
      alternateName: ['تیل‌ساماناس', 'Tillsammans SE'],
      url: SITE,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE}/assets/images/icons/icon-512.png`,
        width: 512,
        height: 512,
      },
      email: 'safety@tillsamanas.se',
    });
    // Only facts that exist in the project are published: no invented founder,
    // founding date or social profiles.
    expect(organization).not.toHaveProperty('founder');
    expect(organization).not.toHaveProperty('foundingDate');
    expect(organization).not.toHaveProperty('sameAs');
    expect(typeof organization.description).toBe('string');
    expect((organization.description as string).length).toBeGreaterThan(20);

    expect(website).toMatchObject({
      '@type': 'WebSite',
      '@id': `${SITE}/#website`,
      name: 'Tillsamanas',
      alternateName: 'تیل‌ساماناس',
      url: SITE,
      inLanguage,
      publisher: { '@id': `${SITE}/#organization` },
    });
    expect(typeof website.description).toBe('string');
    expect((website.description as string).length).toBeGreaterThan(20);
  });

  it('keeps the localized descriptions distinct', () => {
    const descriptionOf = (lang: 'fa' | 'sv' | 'en') =>
      (siteGraph(lang)['@graph'] as Array<Record<string, unknown>>).map((node) => node.description);
    const fa = descriptionOf('fa');
    const sv = descriptionOf('sv');
    const en = descriptionOf('en');
    expect(new Set([fa[0], sv[0], en[0]]).size).toBe(3);
    expect(new Set([fa[1], sv[1], en[1]]).size).toBe(3);
  });

  it('never emits SearchAction, FAQPage or LocalBusiness', () => {
    for (const lang of ['fa', 'sv', 'en'] as const) {
      const json = JSON.stringify(siteGraph(lang));
      expect(json).not.toContain('SearchAction');
      expect(json).not.toContain('FAQPage');
      expect(json).not.toContain('LocalBusiness');
    }
  });
});

describe('eventsItemList', () => {
  it('returns null when there is nothing eligible to list', () => {
    expect(eventsItemList([], 'en', NOW)).toBeNull();
    expect(
      eventsItemList(
        [
          makeEvent({ isDemo: true }),
          makeEvent({ cancelledAt: '2026-12-20T09:00:00.000Z' }),
          makeEvent({ joinPolicy: 'INVITE_ONLY' }),
          makeEvent({ title: '   ' }),
          makeEvent({ venue: ' ', city: '' }),
          makeEvent({ startsAt: '2026-12-20T09:00:00.000Z', endsAt: '2026-12-20T12:00:00.000Z' }),
        ],
        'en',
        NOW
      )
    ).toBeNull();
  });

  it('drops demo, cancelled, invite-only, empty, placeless and ended events', () => {
    const events: EventItem[] = [
      makeEvent({ id: 'kept-open', joinPolicy: 'OPEN' }),
      makeEvent({ id: 'kept-approval', joinPolicy: 'APPROVAL' }),
      makeEvent({ id: 'demo', isDemo: true }),
      makeEvent({ id: 'cancelled', cancelledAt: '2026-12-21T08:00:00.000Z' }),
      makeEvent({ id: 'invite', joinPolicy: 'INVITE_ONLY' }),
      makeEvent({ id: 'untitled', title: '  ' }),
      makeEvent({ id: 'placeless', venue: '', city: '   ' }),
      makeEvent({ id: 'ended-by-end', startsAt: '2026-12-21T10:00:00.000Z', endsAt: '2026-12-22T09:59:59.000Z' }),
      makeEvent({ id: 'live', startsAt: '2026-12-22T09:00:00.000Z', endsAt: '2026-12-22T11:00:00.000Z' }),
      makeEvent({ id: 'ended-by-start', startsAt: '2026-12-22T09:59:59.000Z', endsAt: null }),
      makeEvent({ id: 'bad-start', startsAt: 'not a date', endsAt: null }),
      makeEvent({ id: 'bad-end-future-start', startsAt: '2026-12-24T10:00:00.000Z', endsAt: 'not a date' }),
      makeEvent({ id: 'bad-end-past-start', startsAt: '2026-12-21T10:00:00.000Z', endsAt: 'not a date' }),
    ];

    const list = eventsItemList(events, 'en', NOW) as unknown as ListShape;

    expect(list.itemListElement.map((entry) => entry.item.url)).toEqual([
      `${SITE}/en/events/kept-open`,
      `${SITE}/en/events/kept-approval`,
      `${SITE}/en/events/live`,
      `${SITE}/en/events/bad-end-future-start`,
    ]);
    expect(list.numberOfItems).toBe(4);
    expect(list.itemListElement.map((entry) => entry.position)).toEqual([1, 2, 3, 4]);
  });

  it('maps an eligible event to one complete Event object', () => {
    const list = eventsItemList([makeEvent()], 'en', NOW) as unknown as ListShape;
    const itemUrl = `${SITE}/en/events/evt-1`;

    expect(list).toEqual({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Iranian events in Sweden',
      url: `${SITE}/en/events`,
      numberOfItems: 1,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          item: {
            '@type': 'Event',
            name: 'Yalda Night',
            startDate: '2026-12-25T17:00:00.000Z',
            endDate: '2026-12-25T21:00:00.000Z',
            eventStatus: 'https://schema.org/EventScheduled',
            eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
            location: {
              '@type': 'Place',
              name: 'Folkets Hus',
              address: {
                '@type': 'PostalAddress',
                addressLocality: 'Stockholm',
                addressCountry: 'SE',
              },
            },
            organizer: { '@type': 'Person', name: 'Sara' },
            url: itemUrl,
            description: 'Persian poetry and fika.',
            image: `${SITE}/assets/images/launch/launch-02.jpg`,
            offers: {
              '@type': 'Offer',
              price: 120,
              priceCurrency: 'SEK',
              availability: 'https://schema.org/InStock',
              validFrom: '2026-12-25T17:00:00.000Z',
              url: itemUrl,
            },
          },
        },
      ],
    });
  });

  it('handles city-only, venue-only, free, unpriced, hostless and external-image events', () => {
    const events: EventItem[] = [
      // City only, finished end date left out, absolute image kept, free offer.
      makeEvent({
        id: 'city-only',
        venue: '   ',
        city: '  Malmö ',
        endsAt: null,
        description: '   ',
        hostName: '   ',
        imageUrl: '  https://cdn.example.com/event.jpg  ',
        priceSEK: 0,
        isFree: true,
      }),
      // Venue only, no host, negative price (no offer), unparseable end date.
      makeEvent({
        id: 'venue-only',
        venue: '  Stadsbiblioteket ',
        city: '',
        hostName: undefined,
        priceSEK: -10,
        imageUrl: '',
        endsAt: 'soon',
        startsAt: '2026-12-26T12:00:00.000Z',
      }),
      // Non-finite price: no offer.
      makeEvent({ id: 'priceless', priceSEK: Number.NaN }),
    ];

    const list = eventsItemList(events, 'sv', NOW) as unknown as ListShape;
    expect(list.name).toBe('Iranska evenemang i Sverige');
    expect(list.url).toBe(`${SITE}/sv/events`);
    expect(list.numberOfItems).toBe(3);

    const [cityOnly, venueOnly, priceless] = list.itemListElement.map((entry) => entry.item);

    expect(cityOnly).toEqual({
      '@type': 'Event',
      name: 'Yalda Night',
      startDate: '2026-12-25T17:00:00.000Z',
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: {
        '@type': 'Place',
        name: 'Malmö',
        address: { '@type': 'PostalAddress', addressLocality: 'Malmö', addressCountry: 'SE' },
      },
      organizer: { '@type': 'Organization', name: 'Tillsamanas', url: SITE },
      url: `${SITE}/sv/events/city-only`,
      image: 'https://cdn.example.com/event.jpg',
      offers: {
        '@type': 'Offer',
        price: 0,
        priceCurrency: 'SEK',
        availability: 'https://schema.org/InStock',
        validFrom: '2026-12-25T17:00:00.000Z',
        url: `${SITE}/sv/events/city-only`,
      },
    });
    expect('description' in cityOnly).toBe(false);
    expect('endDate' in cityOnly).toBe(false);

    expect(venueOnly).toEqual({
      '@type': 'Event',
      name: 'Yalda Night',
      startDate: '2026-12-26T12:00:00.000Z',
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: {
        '@type': 'Place',
        name: 'Stadsbiblioteket',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Stadsbiblioteket',
          addressCountry: 'SE',
        },
      },
      organizer: { '@type': 'Organization', name: 'Tillsamanas', url: SITE },
      url: `${SITE}/sv/events/venue-only`,
      image: {
        '@type': 'ImageObject',
        url: `${SITE}/og/events/venue-only/sv`,
        width: 1200,
        height: 630,
      },
      description: 'Persian poetry and fika.',
    });
    expect('offers' in venueOnly).toBe(false);
    expect('endDate' in venueOnly).toBe(false);

    expect(priceless.offers).toBeUndefined();
    expect(priceless.url).toBe(`${SITE}/sv/events/priceless`);
  });

  it('uses the generated card, not the default illustration, as the Event image', () => {
    const list = eventsItemList(
      [makeEvent({ id: 'evt-card', imageUrl: ' /assets/images/event-placeholder.png ' })],
      'en',
      NOW
    ) as unknown as ListShape;
    expect(list.itemListElement[0].item.image).toEqual({
      '@type': 'ImageObject',
      url: `${SITE}/og/events/evt-card/en`,
      width: 1200,
      height: 630,
    });
    expect(JSON.stringify(list)).not.toContain('event-placeholder');
  });

  it('localizes the Persian list and encodes event ids in the page path', () => {
    const list = eventsItemList(
      [makeEvent({ id: 'evt/2 x', startsAt: '2026-12-28T10:00:00.000Z', endsAt: null })],
      'fa',
      NOW
    ) as unknown as ListShape;

    expect(list.name).toBe('ایونت‌های ایرانیان سوئد');
    expect(list.url).toBe(`${SITE}/events`);
    expect(list.itemListElement[0].item.url).toBe(`${SITE}/events/evt%2F2%20x`);
  });

  it('caps the list at the first 24 eligible events in feed order matching EventsTab PAGE_SIZE', () => {
    const events = Array.from({ length: 30 }, (_, index) =>
      makeEvent({ id: `evt-${index}`, title: `Event ${index}` })
    );

    const list = eventsItemList(events, 'en', NOW) as unknown as ListShape;

    expect(list.numberOfItems).toBe(24);
    expect(list.itemListElement).toHaveLength(24);
    expect(list.itemListElement[0].position).toBe(1);
    expect(list.itemListElement[23].position).toBe(24);
    expect(list.itemListElement[0].item.url).toBe(`${SITE}/en/events/evt-0`);
    expect(list.itemListElement[23].item.url).toBe(`${SITE}/en/events/evt-23`);
  });

  it('includes GeoCoordinates, updatedAt validFrom, and Persian title localization', () => {
    const list = eventsItemList(
      [
        makeEvent({
          id: 'evt-fa',
          title: 'English Title',
          persianTitle: 'عنوان فارسی دورهمی',
          latitude: 59.3293,
          longitude: 18.0686,
          updatedAt: '2026-12-21T12:00:00.000Z',
        }),
      ],
      'fa',
      NOW
    ) as unknown as ListShape;
    const item = list.itemListElement[0].item;
    expect(item.name).toBe('عنوان فارسی دورهمی');
    expect((item.location as Record<string, unknown>).geo).toEqual({
      '@type': 'GeoCoordinates',
      latitude: 59.3293,
      longitude: 18.0686,
    });
    expect((item.offers as Record<string, unknown>).validFrom).toBe('2026-12-21T12:00:00.000Z');
  });

  it('uses the current time when no clock is supplied', () => {
    const future = makeEvent({ startsAt: '2999-01-01T00:00:00.000Z', endsAt: null });
    const list = eventsItemList([future], 'en') as unknown as ListShape;
    expect(list.numberOfItems).toBe(1);
  });
});

interface EventPageShape {
  '@context': string;
  '@graph': Array<Record<string, unknown>>;
}

describe('eventPageGraph', () => {
  it.each([
    ['fa', SITE, `${SITE}/events`, `${SITE}/events/evt-1`, 'خانه', 'ایونت‌ها'],
    ['sv', `${SITE}/sv`, `${SITE}/sv/events`, `${SITE}/sv/events/evt-1`, 'Hem', 'Evenemang'],
    ['en', `${SITE}/en`, `${SITE}/en/events`, `${SITE}/en/events/evt-1`, 'Home', 'Events'],
  ] as const)(
    'emits the Event (url = detail page) and the localized breadcrumb trail for %s',
    (lang, homeUrl, eventsUrl, eventUrl, homeName, eventsName) => {
      const graph = eventPageGraph(makeEvent(), lang, NOW) as unknown as EventPageShape;

      expect(graph['@context']).toBe('https://schema.org');
      expect(graph['@graph']).toHaveLength(3);
      const [organization, eventNode, breadcrumbs] = graph['@graph'];
      expect(organization).toMatchObject({
        '@type': 'Organization',
        '@id': `${SITE}/#organization`,
        name: 'Tillsamanas',
      });
      expect(eventNode).toMatchObject({
        '@type': 'Event',
        name: 'Yalda Night',
        url: eventUrl,
        image: `${SITE}/assets/images/launch/launch-02.jpg`,
        offers: {
          '@type': 'Offer',
          price: 120,
          priceCurrency: 'SEK',
          availability: 'https://schema.org/InStock',
          url: eventUrl,
        },
      });
      expect(breadcrumbs).toEqual({
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: homeName, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: eventsName, item: eventsUrl },
          { '@type': 'ListItem', position: 3, name: 'Yalda Night', item: eventUrl },
        ],
      });
    }
  );

  it('uses the localized generated card in the Event page graph when there is no cover', () => {
    const graph = eventPageGraph(
      makeEvent({ id: 'evt/card', imageUrl: '' }),
      'fa',
      NOW
    ) as unknown as EventPageShape;
    expect(graph['@graph'][1].image).toEqual({
      '@type': 'ImageObject',
      url: `${SITE}/og/events/evt%2Fcard/fa`,
      width: 1200,
      height: 630,
    });
  });

  it('keeps the shared Organization and breadcrumb trail when the event is not listable, and emits EventCancelled for upcoming cancelled events', () => {
    const notListable: EventItem[] = [
      makeEvent({ isDemo: true }),
      makeEvent({ joinPolicy: 'INVITE_ONLY' }),
      makeEvent({ startsAt: '2026-12-20T09:00:00.000Z', endsAt: '2026-12-20T12:00:00.000Z' }),
      makeEvent({ title: '   ' }),
      makeEvent({ venue: '', city: '' }),
    ];
    for (const event of notListable) {
      const graph = eventPageGraph(event, 'en', NOW) as unknown as EventPageShape;
      expect(graph['@graph']).toHaveLength(2);
      expect(graph['@graph'].map((node) => node['@type'])).toEqual([
        'Organization',
        'BreadcrumbList',
      ]);
    }

    const cancelledUpcoming = makeEvent({
      cancelledAt: '2026-12-21T08:00:00.000Z',
    });
    const cancelledGraph = eventPageGraph(
      cancelledUpcoming,
      'en',
      NOW
    ) as unknown as EventPageShape;
    expect(cancelledGraph['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'Event',
      'BreadcrumbList',
    ]);
    expect(cancelledGraph['@graph'][1].eventStatus).toBe('https://schema.org/EventCancelled');
    expect(cancelledGraph['@graph'][1].offers).toBeUndefined();
  });

  it('points Tillsamanas-hosted and hostless events at the shared Organization id', () => {
    for (const event of [
      makeEvent({ hostName: undefined }),
      makeEvent({ hostName: 'Tillsamanas' }),
      makeEvent({ hostName: 'تیل‌ساماناس' }),
    ]) {
      const graph = eventPageGraph(event, 'en', NOW) as unknown as EventPageShape;
      expect(graph['@graph'][1].organizer).toEqual({ '@id': `${SITE}/#organization` });
    }
    const person = eventPageGraph(makeEvent({ hostName: 'Sara' }), 'en', NOW) as unknown as EventPageShape;
    expect(person['@graph'][1].organizer).toEqual({ '@type': 'Person', name: 'Sara' });
  });

  it('uses the current time when no clock is supplied', () => {
    const future = makeEvent({ startsAt: '2999-01-01T00:00:00.000Z', endsAt: null });
    const graph = eventPageGraph(future, 'en') as unknown as EventPageShape;
    expect(graph['@graph']).toHaveLength(3);
    expect(graph['@graph'][1]['@type']).toBe('Event');
  });
});

describe('serializeJsonLd and JsonLd', () => {
  it('escapes tag, line-separator and missing values into safe JSON', () => {
    expect(serializeJsonLd('</script>')).toBe('"\\u003c/script>"');
    expect(serializeJsonLd('a\u2028b\u2029c')).toBe('"a\\u2028b\\u2029c"');
    expect(serializeJsonLd(undefined)).toBe('null');
    expect(serializeJsonLd(null)).toBe('null');
  });

  it('renders a JSON-LD script that parses back to the original data', () => {
    const data = {
      '@context': 'https://schema.org',
      name: '</script><script>alert("x")</script>',
      note: 'line\u2028break\u2029here',
    };
    const { container } = render(<JsonLd data={data} />);
    const script = container.querySelector('script[type="application/ld+json"]');

    expect(script).not.toBeNull();
    const html = script?.innerHTML ?? '';
    expect(html).not.toContain('<');
    expect(html).not.toContain('\u2028');
    expect(html).not.toContain('\u2029');
    expect(JSON.parse(html)).toEqual(data);
  });
});
