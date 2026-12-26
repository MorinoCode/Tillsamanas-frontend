import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as persianFeed } from '@/app/feed.xml/route';
import { GET as localeFeed } from '@/app/[locale]/feed.xml/route';
import { GET as persianCityFeed } from '@/app/(fa)/cities/[slug]/feed.xml/route';
import { GET as localeCityFeed } from '@/app/[locale]/cities/[slug]/feed.xml/route';
import {
  buildEventFeed,
  EVENT_FEED_COPY,
  eventFeedPath,
  eventFeedUrl,
  isEventFeedPath,
  MAX_FEED_EVENTS,
} from '@/lib/eventFeed';
import { makeEvent } from './support/harness';

const SITE = 'https://tillsamanas.test';
const NOW = Date.parse('2026-12-22T10:00:00.000Z');

const serverApi = vi.hoisted(() => ({ getFeedEvents: vi.fn() }));
vi.mock('@/lib/serverApi', () => serverApi);

function entryBlocks(xml: string): string[] {
  return xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
}

describe('event feed paths and URLs', () => {
  it('gives each language one root-level feed path', () => {
    expect(eventFeedPath('fa')).toBe('/feed.xml');
    expect(eventFeedPath('sv')).toBe('/sv/feed.xml');
    expect(eventFeedPath('en')).toBe('/en/feed.xml');
    expect(eventFeedUrl('fa')).toBe(`${SITE}/feed.xml`);
    expect(eventFeedUrl('sv')).toBe(`${SITE}/sv/feed.xml`);
    expect(eventFeedUrl('en')).toBe(`${SITE}/en/feed.xml`);

    expect(isEventFeedPath('/feed.xml')).toBe(true);
    expect(isEventFeedPath('/sv/feed.xml')).toBe(true);
    expect(isEventFeedPath('/en/feed.xml')).toBe(true);
    expect(isEventFeedPath('/fa/feed.xml')).toBe(false);
    expect(isEventFeedPath('/de/feed.xml')).toBe(false);
    expect(isEventFeedPath('/feed.xml/extra')).toBe(false);
    expect(isEventFeedPath('/events')).toBe(false);

    expect(eventFeedPath('fa', 'stockholm')).toBe('/cities/stockholm/feed.xml');
    expect(eventFeedPath('sv', 'goteborg')).toBe('/sv/cities/goteborg/feed.xml');
    expect(eventFeedPath('en', 'malmo')).toBe('/en/cities/malmo/feed.xml');
    expect(eventFeedUrl('en', 'uppsala')).toBe(`${SITE}/en/cities/uppsala/feed.xml`);
    expect(isEventFeedPath('/cities/stockholm/feed.xml')).toBe(true);
    expect(isEventFeedPath('/sv/cities/goteborg/feed.xml')).toBe(true);
    expect(isEventFeedPath('/en/cities/malmo/feed.xml')).toBe(true);
    expect(isEventFeedPath('/cities/paris/feed.xml')).toBe(false);
    expect(isEventFeedPath('/sv/cities/stockholm/extra/feed.xml')).toBe(false);
    expect(isEventFeedPath('/de/cities/stockholm/feed.xml')).toBe(false);
  });
});

describe('buildEventFeed', () => {
  it('lists eligible upcoming events soonest first, localized, escaped and linked to event pages', () => {
    const events = [
      makeEvent({
        id: 'later',
        title: 'Fika & <Poetry> "Night"',
        startsAt: '2026-12-26T17:00:00.000Z',
        endsAt: '2026-12-26T19:00:00.000Z',
        updatedAt: '2026-12-21T08:00:00.000Z',
        description: 'Warm & cozy \u0007 <script> evening with poetry and fika.',
      }),
      makeEvent({
        id: 'sooner',
        title: 'Yalda Night',
        persianTitle: 'شب یلدا',
        startsAt: '2026-12-24T17:00:00.000Z',
        endsAt: null,
        description: '   ',
      }),
      makeEvent({ id: 'demo', isDemo: true }),
      makeEvent({ id: 'invite', joinPolicy: 'INVITE_ONLY' }),
      makeEvent({ id: 'cancelled', cancelledAt: '2026-12-21T08:00:00.000Z' }),
      makeEvent({ id: 'ended', startsAt: '2026-12-20T17:00:00.000Z', endsAt: null }),
      makeEvent({ id: 'untitled', title: '   ' }),
      makeEvent({ id: 'placeless', venue: '   ', city: ' ' }),
    ];

    const xml = buildEventFeed(events, 'fa', NOW);

    expect(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>\n')).toBe(true);
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="fa">');
    expect(xml).toContain(`<id>${SITE}/feed.xml</id>`);
    expect(xml).toContain(`<title>${EVENT_FEED_COPY.fa.title}</title>`);
    expect(xml).toContain(`<subtitle>${EVENT_FEED_COPY.fa.subtitle}</subtitle>`);
    expect(xml).toContain('<updated>2026-12-21T08:00:00.000Z</updated>');
    expect(xml).toContain(
      `<link rel="self" type="application/atom+xml" href="${SITE}/feed.xml"/>`
    );
    expect(xml).toContain(
      `<link rel="alternate" type="text/html" href="${SITE}/events"/>`
    );
    expect(xml).toContain('<author>');
    expect(xml).toContain('<name>Tillsamanas</name>');

    const entries = entryBlocks(xml);
    expect(entries).toHaveLength(2);

    expect(entries[0]).toContain(`<id>${SITE}/events/sooner</id>`);
    expect(entries[0]).toContain('<title>شب یلدا</title>');
    expect(entries[0]).toContain(
      `<link rel="alternate" type="text/html" href="${SITE}/events/sooner"/>`
    );
    expect(entries[0]).toContain('<updated>2026-12-22T10:00:00.000Z</updated>');
    expect(entries[0]).toContain('<category term="CULTURE" label="فرهنگ و هنر"/>');
    expect(entries[0]).toContain('<category term="Stockholm"/>');
    expect(entries[0]).toContain('<summary>');
    expect(entries[0]).toContain('Södermalm, Stockholm');
    expect(entries[0]).not.toContain('\u0007');

    expect(entries[1]).toContain(`<id>${SITE}/events/later</id>`);
    expect(entries[1]).toContain(
      '<title>Fika &amp; &lt;Poetry&gt; &quot;Night&quot;</title>'
    );
    expect(entries[1]).toContain('<updated>2026-12-21T08:00:00.000Z</updated>');
    expect(entries[1]).toContain('Warm &amp; cozy  &lt;script&gt; evening');
    expect(xml).not.toContain('http://www.w3.org/2005/Atom" xml:lang="fa"><entry><id>');

    for (const id of ['demo', 'invite', 'cancelled', 'ended', 'untitled', 'placeless']) {
      expect(xml).not.toContain(`/events/${id}<`);
    }
  });

  it('builds the English and Swedish feeds with localized titles, links and copy', () => {
    const event = makeEvent({
      id: 'evt/2 x',
      title: 'Yalda Night',
      persianTitle: 'شب یلدا',
      startsAt: '2026-12-24T17:00:00.000Z',
      description: 'Poetry and fika.',
    });

    const en = buildEventFeed([event], 'en', NOW);
    expect(en).toContain('xml:lang="en"');
    expect(en).toContain(`<title>${EVENT_FEED_COPY.en.title}</title>`);
    expect(en).toContain(`<link rel="self" type="application/atom+xml" href="${SITE}/en/feed.xml"/>`);
    expect(en).toContain(`<link rel="alternate" type="text/html" href="${SITE}/en/events"/>`);
    expect(en).toContain(`<id>${SITE}/en/events/evt%2F2%20x</id>`);
    expect(en).toContain('<title>Yalda Night</title>');
    expect(en).toContain('<category term="CULTURE" label="Culture &amp; Art"/>');
    expect(en).toContain('<category term="Stockholm"/>');
    expect(en).toContain('Poetry and fika.');

    const sv = buildEventFeed([event], 'sv', NOW);
    expect(sv).toContain('xml:lang="sv"');
    expect(sv).toContain(`<title>${EVENT_FEED_COPY.sv.title}</title>`);
    expect(sv).toContain(`<link rel="self" type="application/atom+xml" href="${SITE}/sv/feed.xml"/>`);
    expect(sv).toContain(`<id>${SITE}/sv/events/evt%2F2%20x</id>`);
    expect(sv).toContain('<title>Yalda Night</title>');
  });

  it('adds category and city tags and omits the city tag for a venue-only event', () => {
    const xml = buildEventFeed(
      [
        makeEvent({
          id: 'fika',
          category: 'FIKA',
          city: 'Stockholm',
          startsAt: '2026-12-26T17:00:00.000Z',
        }),
        makeEvent({
          id: 'venue-only',
          category: 'GAMES',
          city: '   ',
          venue: 'Folkets Hus',
          startsAt: '2026-12-27T17:00:00.000Z',
        }),
      ],
      'sv',
      NOW
    );
    const entries = entryBlocks(xml);
    expect(entries[0]).toContain('<category term="FIKA" label="Fika &amp; Kaffe"/>');
    expect(entries[0]).toContain('<category term="Stockholm"/>');
    expect(entries[1]).toContain('<category term="GAMES" label="Spel &amp; Maffia"/>');
    expect(entries[1].match(/<category /g)).toHaveLength(1);
    expect(entries[1]).not.toContain('<category term=""/>');
  });

  it('keeps an empty feed valid with the current time and preserves a valid event timestamp', () => {
    const empty = buildEventFeed([], 'en', NOW);
    expect(empty).toContain('<updated>2026-12-22T10:00:00.000Z</updated>');
    expect(empty).not.toContain('<entry>');
    expect(empty.endsWith('</feed>\n')).toBe(true);

    const invalid = buildEventFeed(
      [
        makeEvent({
          id: 'bad-update',
          updatedAt: 'not a date',
          startsAt: '2999-01-01T17:00:00.000Z',
          endsAt: null,
        }),
      ],
      'en',
      NOW
    );
    expect(invalid).toContain('<updated>2026-12-22T10:00:00.000Z</updated>');
  });

  it('caps the feed at the first fifty events and uses the current clock by default', () => {
    const events = Array.from({ length: MAX_FEED_EVENTS + 2 }, (_, index) =>
      makeEvent({
        id: `evt-${index}`,
        startsAt: new Date(Date.UTC(2999, 0, 1, 0, index)).toISOString(),
        endsAt: null,
      })
    );
    const xml = buildEventFeed([...events].reverse(), 'en');
    const entries = entryBlocks(xml);
    expect(entries).toHaveLength(MAX_FEED_EVENTS);
    expect(entries[0]).toContain('/events/evt-0<');
    expect(entries[MAX_FEED_EVENTS - 1]).toContain(`/events/evt-${MAX_FEED_EVENTS - 1}<`);
    expect(xml).not.toContain(`/events/evt-${MAX_FEED_EVENTS}<`);
  });
});

describe('event feed routes', () => {
  const event = makeEvent({
    id: 'feed-event',
    title: 'Feed Fika',
    startsAt: '2999-01-01T17:00:00.000Z',
    endsAt: null,
  });

  beforeEach(() => {
    serverApi.getFeedEvents.mockReset();
  });

  it('serves the Persian feed at /feed.xml with Atom headers', async () => {
    serverApi.getFeedEvents.mockResolvedValue([event]);
    const res = await persianFeed();

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/atom+xml; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('public, max-age=300, s-maxage=300');
    const body = await res.text();
    expect(body).toContain('<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="fa">');
    expect(body).toContain(`<id>${SITE}/events/feed-event</id>`);
  });

  it.each(['sv', 'en'] as const)('serves the %s feed under its language prefix', async (locale) => {
    serverApi.getFeedEvents.mockResolvedValue([event]);
    const res = await localeFeed(new Request(`https://tillsamanas.test/${locale}/feed.xml`), {
      params: Promise.resolve({ locale }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/atom+xml; charset=utf-8');
    const body = await res.text();
    expect(body).toContain(`xml:lang="${locale}"`);
    expect(body).toContain(`<id>${SITE}/${locale}/events/feed-event</id>`);
  });

  it('returns a no-store 503 instead of an empty feed when the API fails', async () => {
    serverApi.getFeedEvents.mockRejectedValue(new Error('offline'));
    const res = await persianFeed();

    expect(res.status).toBe(503);
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.text()).toBe('Event feed temporarily unavailable');
  });

  it('returns a no-store 404 for an unsupported feed locale without fetching events', async () => {
    const res = await localeFeed(new Request('https://tillsamanas.test/de/feed.xml'), {
      params: Promise.resolve({ locale: 'de' }),
    });

    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.text()).toBe('Not found');
    expect(serverApi.getFeedEvents).not.toHaveBeenCalled();
  });
});

describe('city event feeds', () => {
  const stockholm = makeEvent({
    id: 'sthlm',
    title: 'Stockholm Fika',
    city: 'Stockholm',
    startsAt: '2999-01-02T17:00:00.000Z',
    endsAt: null,
  });
  const goteborg = makeEvent({
    id: 'gbg',
    title: 'Göteborg Fika',
    city: 'Göteborg',
    startsAt: '2999-01-01T17:00:00.000Z',
    endsAt: null,
  });
  const malmo = makeEvent({
    id: 'malmo',
    title: 'Malmö Fika',
    city: 'Malmö',
    startsAt: '2999-01-01T17:00:00.000Z',
    endsAt: null,
  });
  const now = Date.parse('2026-12-22T10:00:00.000Z');
  const city = (slug: 'stockholm' | 'goteborg' | 'malmo', label: string) => ({
    slug,
    city: slug === 'stockholm' ? 'Stockholm' : slug === 'goteborg' ? 'Göteborg' : 'Malmö',
    label,
  });

  beforeEach(() => {
    serverApi.getFeedEvents.mockReset();
  });

  it.each([
    ['fa', 'stockholm', 'استکهلم', 'ایونت‌های ایرانیان استکهلم — تیل‌ساماناس', '/cities/stockholm'],
    ['sv', 'stockholm', 'Stockholm', 'Iranska evenemang i Stockholm — Tillsamanas', '/sv/cities/stockholm'],
    ['en', 'stockholm', 'Stockholm', 'Iranian events in Stockholm — Tillsamanas', '/en/cities/stockholm'],
  ] as const)(
    'filters and localizes the %s city feed',
    (lang, slug, label, title, alternate) => {
      const xml = buildEventFeed([stockholm, goteborg], lang, now, city(slug, label));
      expect(xml).toContain(`<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang}">`);
      expect(xml).toContain(`<title>${title}</title>`);
      expect(xml).toContain(
        `<link rel="self" type="application/atom+xml" href="${SITE}${lang === 'fa' ? '' : `/${lang}`}/cities/${slug}/feed.xml"/>`
      );
      expect(xml).toContain(`<link rel="alternate" type="text/html" href="${SITE}${alternate}"/>`);
      expect(xml).toContain(`/events/sthlm<`);
      expect(xml).not.toContain('/events/gbg<');
    }
  );

  it('serves city feeds at all prefixed paths and 404s unknown cities or locales without fetching', async () => {
    serverApi.getFeedEvents.mockResolvedValue([stockholm, goteborg, malmo]);

    const fa = await persianCityFeed(new Request('https://tillsamanas.test/cities/stockholm/feed.xml'), {
      params: Promise.resolve({ slug: 'stockholm' }),
    });
    expect(fa.status).toBe(200);
    expect(fa.headers.get('content-type')).toBe('application/atom+xml; charset=utf-8');
    expect(await fa.text()).toContain(`<id>${SITE}/cities/stockholm/feed.xml</id>`);
    expect(serverApi.getFeedEvents).toHaveBeenLastCalledWith(MAX_FEED_EVENTS, 'Stockholm');

    const sv = await localeCityFeed(
      new Request('https://tillsamanas.test/sv/cities/goteborg/feed.xml'),
      { params: Promise.resolve({ locale: 'sv', slug: 'goteborg' }) }
    );
    expect(sv.status).toBe(200);
    expect(await sv.text()).toContain(`<id>${SITE}/sv/events/gbg</id>`);
    expect(serverApi.getFeedEvents).toHaveBeenLastCalledWith(MAX_FEED_EVENTS, 'Göteborg');

    const en = await localeCityFeed(
      new Request('https://tillsamanas.test/en/cities/malmo/feed.xml'),
      { params: Promise.resolve({ locale: 'en', slug: 'malmo' }) }
    );
    expect(en.status).toBe(200);
    expect(await en.text()).toContain(`<title>Iranian events in Malmö — Tillsamanas</title>`);
    expect(serverApi.getFeedEvents).toHaveBeenLastCalledWith(MAX_FEED_EVENTS, 'Malmö');

    serverApi.getFeedEvents.mockClear();
    const badLocale = await localeCityFeed(
      new Request('https://tillsamanas.test/de/cities/stockholm/feed.xml'),
      { params: Promise.resolve({ locale: 'de', slug: 'stockholm' }) }
    );
    expect(badLocale.status).toBe(404);
    expect(badLocale.headers.get('cache-control')).toBe('no-store');
    expect(await badLocale.text()).toBe('Not found');

    const badCity = await persianCityFeed(new Request('https://tillsamanas.test/cities/paris/feed.xml'), {
      params: Promise.resolve({ slug: 'paris' }),
    });
    expect(badCity.status).toBe(404);
    expect(await badCity.text()).toBe('Not found');

    const badLocaleCity = await localeCityFeed(
      new Request('https://tillsamanas.test/sv/cities/paris/feed.xml'),
      { params: Promise.resolve({ locale: 'sv', slug: 'paris' }) }
    );
    expect(badLocaleCity.status).toBe(404);
    expect(serverApi.getFeedEvents).not.toHaveBeenCalled();
  });
});

describe('buildEventFeed XML character safety', () => {
  it('strips XML 1.0 illegal code points and lone surrogates but keeps valid astral characters', () => {
    const xml = buildEventFeed(
      [
        makeEvent({
          id: 'illegal-chars',
          title: 'Bad\uFFFE\uFFFF\uD800 Title \u{1F600}',
          startsAt: '2026-12-26T17:00:00.000Z',
          endsAt: '2026-12-26T19:00:00.000Z',
          description: 'Desc\uFFFE\u0000 \u{1F600} ok',
        }),
      ],
      'en',
      NOW
    );
    expect(xml).toContain('<title>Bad Title \u{1F600}</title>');
    expect(xml).not.toContain('\uFFFE');
    expect(xml).not.toContain('\uFFFF');
    expect(xml).not.toContain('\uD800');
    expect(xml).toContain('Desc \u{1F600} ok');
  });
});
