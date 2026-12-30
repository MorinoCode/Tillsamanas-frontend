import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eventSitemapEntries } from '@/app/sitemap';
import { EventPageActions } from '@/components/app/EventPageActions';
import { api } from '@/lib/api';
import { EventPageView } from '@/components/app/pages/EventPageView';
import {
  EVENT_NOT_FOUND_METADATA,
  eventPageHref,
  eventPageMetadata,
  eventPagePath,
  eventPageUrl,
  isListedEvent,
  isPublicEventPage,
  relatedUpcomingEvents,
} from '@/lib/eventPages';
import { EVENT_CALENDAR_LABELS } from '@/lib/eventCalendar';
import { eventCardImage } from '@/lib/eventCard';
import { eventShareCaptions, eventShareTargets } from '@/lib/eventShare';
import { EVENT_PLACEHOLDER } from '@/lib/images';
import { isSafeEventId } from '@/lib/routes';
import { alternateOgLocales } from '@/lib/siteMetadata';
import { getEventForPage, getFeedEvents, getSitemapEvents, loadPublicEvent } from '@/lib/serverApi';
import { formatEventDate, formatEventTime } from '@/lib/time';
import type { EventItem } from '@/lib/types';
import { makeEvent, renderWithApp } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

const SITE = 'https://tillsamanas.test';
const NOW = Date.parse('2026-12-22T10:00:00.000Z');

describe('event page URLs', () => {
  it('accepts UUID and seeded slug ids only', () => {
    expect(isSafeEventId('37af688d-0346-45cd-9800-205fb2d4ce97')).toBe(true);
    expect(isSafeEventId('event_mafia')).toBe(true);
    expect(isSafeEventId('Evt-1')).toBe(true);
    expect(isSafeEventId('')).toBe(false);
    expect(isSafeEventId('a'.repeat(129))).toBe(false);
    expect(isSafeEventId('has space')).toBe(false);
    expect(isSafeEventId('evt/2')).toBe(false);
    expect(isSafeEventId('../etc')).toBe(false);
  });

  it('builds the localized path, href and absolute URL for an event', () => {
    expect(eventPagePath('evt-1')).toBe('/events/evt-1');
    expect(eventPagePath('evt/2 x')).toBe('/events/evt%2F2%20x');
    expect(eventPageHref('fa', 'evt-1')).toBe('/events/evt-1');
    expect(eventPageHref('sv', 'evt-1')).toBe('/sv/events/evt-1');
    expect(eventPageHref('en', 'evt-1')).toBe('/en/events/evt-1');
    expect(eventPageUrl('fa', 'evt-1')).toBe(`${SITE}/events/evt-1`);
    expect(eventPageUrl('sv', 'evt-1')).toBe(`${SITE}/sv/events/evt-1`);
    expect(eventPageUrl('en', 'evt/2 x')).toBe(`${SITE}/en/events/evt%2F2%20x`);
  });
});

describe('public event eligibility', () => {
  it('gives public events a page and keeps demo and invite-only events out', () => {
    expect(isPublicEventPage(makeEvent())).toBe(true);
    expect(isPublicEventPage(makeEvent({ joinPolicy: 'APPROVAL' }))).toBe(true);
    expect(isPublicEventPage(makeEvent({ isDemo: true }))).toBe(false);
    expect(isPublicEventPage(makeEvent({ joinPolicy: 'INVITE_ONLY' }))).toBe(false);
  });

  it('lists only public, upcoming, titled events with a place', () => {
    expect(isListedEvent(makeEvent(), NOW)).toBe(true);
    expect(isListedEvent(makeEvent({ joinPolicy: 'APPROVAL' }), NOW)).toBe(true);
    expect(isListedEvent(makeEvent({ isDemo: true }), NOW)).toBe(false);
    expect(isListedEvent(makeEvent({ joinPolicy: 'INVITE_ONLY' }), NOW)).toBe(false);
    expect(isListedEvent(makeEvent({ cancelledAt: '2026-12-21T08:00:00.000Z' }), NOW)).toBe(false);
    expect(isListedEvent(makeEvent({ title: '   ' }), NOW)).toBe(false);
    expect(isListedEvent(makeEvent({ venue: '', city: '' }), NOW)).toBe(false);
    expect(isListedEvent(makeEvent({ venue: '', city: 'Malmö' }), NOW)).toBe(true);
    expect(isListedEvent(makeEvent({ venue: 'Folkets Hus', city: '' }), NOW)).toBe(true);
    // Ended by its end date, ended by its start when there is no end, and live.
    expect(
      isListedEvent(
        makeEvent({ startsAt: '2026-12-21T10:00:00.000Z', endsAt: '2026-12-22T09:59:59.000Z' }),
        NOW
      )
    ).toBe(false);
    expect(
      isListedEvent(
        makeEvent({ startsAt: '2026-12-22T09:00:00.000Z', endsAt: '2026-12-22T11:00:00.000Z' }),
        NOW
      )
    ).toBe(true);
    expect(
      isListedEvent(makeEvent({ startsAt: '2026-12-22T09:59:59.000Z', endsAt: null }), NOW)
    ).toBe(false);
    expect(isListedEvent(makeEvent({ startsAt: 'not a date', endsAt: null }), NOW)).toBe(false);
    // An unparseable end date falls back to the start instant.
    expect(
      isListedEvent(makeEvent({ startsAt: '2026-12-24T10:00:00.000Z', endsAt: 'soon' }), NOW)
    ).toBe(true);
    expect(
      isListedEvent(makeEvent({ startsAt: '2026-12-21T10:00:00.000Z', endsAt: 'soon' }), NOW)
    ).toBe(false);
    // Uses the current clock when none is supplied.
    expect(isListedEvent(makeEvent({ startsAt: '2999-01-01T00:00:00.000Z', endsAt: null }))).toBe(
      true
    );
  });
});

describe('eventPageMetadata', () => {
  it.each([
    ['fa', 'fa_IR', '/events/evt-1'],
    ['sv', 'sv_SE', '/sv/events/evt-1'],
    ['en', 'en_US', '/en/events/evt-1'],
  ] as const)('builds title, description, canonical, hreflang and cards for %s', (lang, locale, canonical) => {
    const event = makeEvent({
      id: 'evt-1',
      title: '  Yalda Night  ',
      description: '  Persian poetry\nand   fika.  ',
      imageUrl: '/assets/images/launch/launch-02.jpg',
    });
    const meta = eventPageMetadata(event, lang);
    const title = 'Yalda Night | Tillsamanas';

    expect(meta.title).toBe(title);
    expect(meta.description).toBe('Persian poetry and fika.');
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates).toEqual({
      canonical,
      languages: {
        fa: '/events/evt-1',
        sv: '/sv/events/evt-1',
        en: '/en/events/evt-1',
        'x-default': '/events/evt-1',
      },
    });
    const image = { url: '/assets/images/launch/launch-02.jpg', alt: 'Yalda Night' };
    expect(meta.openGraph).toEqual({
      type: 'website',
      siteName: 'Tillsamanas',
      locale,
      alternateLocale: alternateOgLocales(lang),
      url: canonical,
      title,
      description: 'Persian poetry and fika.',
      images: [image],
    });
    expect(meta.twitter).toEqual({
      card: 'summary_large_image',
      title,
      description: 'Persian poetry and fika.',
      images: [image],
    });
  });

  it('marks ended and cancelled event metadata noindex, follow while keeping page metadata', () => {
    const upcoming = makeEvent({ startsAt: '2026-12-24T17:00:00.000Z', endsAt: null });
    const ended = makeEvent({ startsAt: '2026-12-20T17:00:00.000Z', endsAt: null });
    const cancelled = makeEvent({
      startsAt: '2026-12-24T17:00:00.000Z',
      endsAt: null,
      cancelledAt: '2026-12-21T08:00:00.000Z',
    });
    const hidden = [makeEvent({ isDemo: true }), makeEvent({ joinPolicy: 'INVITE_ONLY' })];

    for (const lang of ['fa', 'sv', 'en'] as const) {
      expect(eventPageMetadata(upcoming, lang, NOW).robots).toBeUndefined();
      for (const event of [ended, cancelled, ...hidden]) {
        const meta = eventPageMetadata(event, lang, NOW);
        expect(meta.robots).toEqual({ index: false, follow: true });
        expect(meta.title).toBe('Poetry and fika | Tillsamanas');
        expect(meta.description).toBeTruthy();
        expect(meta.alternates?.canonical).toBeTruthy();
        expect(meta.openGraph).toBeTruthy();
        expect(meta.twitter).toBeTruthy();
      }
    }
  });

  it.each([
    ['fa', 'Poetry and fika — Södermalm, Stockholm؛ ایونت ایرانیان سوئد در تیل‌ساماناس.'],
    ['sv', 'Poetry and fika — Södermalm, Stockholm. Iranskt evenemang i Sverige på Tillsamanas.'],
    [
      'en',
      'Poetry and fika — Södermalm, Stockholm. An Iranian community event in Sweden on Tillsamanas.',
    ],
  ] as const)('falls back to a localized description for %s', (lang, expected) => {
    expect(eventPageMetadata(makeEvent({ description: '   ' }), lang).description).toBe(expected);
  });

  it.each([
    ['fa', 'Poetry and fika؛ ایونت ایرانیان سوئد در تیل‌ساماناس.'],
    ['sv', 'Poetry and fika. Iranskt evenemang i Sverige på Tillsamanas.'],
    ['en', 'Poetry and fika. An Iranian community event in Sweden on Tillsamanas.'],
  ] as const)('omits a missing place from the %s fallback and uses the generated event card', (lang, expected) => {
    const event = makeEvent({ description: '', venue: ' ', city: '', imageUrl: '  ' });
    const meta = eventPageMetadata(event, lang);
    expect(meta.description).toBe(expected);
    expect((meta.openGraph as { images: unknown[] }).images).toEqual([
      eventCardImage(event, lang),
    ]);
    expect((meta.twitter as { images: unknown[] }).images).toEqual([
      eventCardImage(event, lang),
    ]);
  });

  it.each(['fa', 'sv', 'en'] as const)(
    'uses the generated 1200×630 event card in %s when the event has no custom cover',
    (lang) => {
      const event = makeEvent({ id: 'evt-card', imageUrl: ` ${EVENT_PLACEHOLDER} ` });
      const meta = eventPageMetadata(event, lang);
      const card = eventCardImage(event, lang);
      expect(card).toMatchObject({
        url: `/og/events/evt-card/${lang}`,
        width: 1200,
        height: 630,
        type: 'image/png',
      });
      expect(card.alt).toContain('Poetry and fika');
      expect(card.alt).toContain('Stockholm');
      expect((meta.openGraph as { images: unknown[] }).images).toEqual([card]);
      expect((meta.twitter as { images: unknown[] }).images).toEqual([card]);
    }
  );

  it('uses the generated card for a blank cover and keeps a custom cover image as-is', () => {
    const blank = makeEvent({ id: 'evt-blank', imageUrl: '   ' });
    expect((eventPageMetadata(blank, 'sv').openGraph as { images: unknown[] }).images).toEqual([
      eventCardImage(blank, 'sv'),
    ]);
    const cover = makeEvent({
      id: 'evt-cover',
      imageUrl: 'https://images.unsplash.com/photo.jpg',
    });
    expect((eventPageMetadata(cover, 'en').openGraph as { images: unknown[] }).images).toEqual([
      { url: 'https://images.unsplash.com/photo.jpg', alt: 'Poetry and fika' },
    ]);
  });

  it('truncates a long description with an ellipsis', () => {
    const long = `${'a'.repeat(170)}   end`;
    const meta = eventPageMetadata(makeEvent({ description: long }), 'en');
    expect(meta.description).toHaveLength(160);
    expect(meta.description?.endsWith('…')).toBe(true);
  });

  it('marks a missing event as a noindex 404', () => {
    expect(EVENT_NOT_FOUND_METADATA).toEqual({
      title: '404 | Tillsamanas',
      robots: { index: false, follow: false },
    });
  });
});

describe('eventSitemapEntries', () => {
  it('lists each upcoming public event in three languages with a real lastmod', () => {
    const events: EventItem[] = [
      makeEvent({ id: 'evt-1', updatedAt: '2026-12-21T08:00:00.000Z' }),
      makeEvent({ id: 'evt-2', updatedAt: 'not a date' }),
      makeEvent({ id: 'evt-3' }),
      makeEvent({ id: 'demo', isDemo: true }),
      makeEvent({ id: 'invite', joinPolicy: 'INVITE_ONLY' }),
      makeEvent({ id: 'cancelled', cancelledAt: '2026-12-21T09:00:00.000Z' }),
      makeEvent({ id: 'ended', startsAt: '2026-12-21T09:00:00.000Z', endsAt: null }),
    ];

    const entries = eventSitemapEntries(events, NOW);

    expect(entries).toHaveLength(9);
    expect(entries.slice(0, 3)).toEqual([
      {
        url: `${SITE}/events/evt-1`,
        alternates: {
          languages: {
            fa: `${SITE}/events/evt-1`,
            sv: `${SITE}/sv/events/evt-1`,
            en: `${SITE}/en/events/evt-1`,
            'x-default': `${SITE}/events/evt-1`,
          },
        },
        lastModified: new Date('2026-12-21T08:00:00.000Z'),
        changeFrequency: 'weekly',
        priority: 0.7,
      },
      expect.objectContaining({ url: `${SITE}/sv/events/evt-1` }),
      expect.objectContaining({ url: `${SITE}/en/events/evt-1` }),
    ]);
    // No invented lastmod: a missing or unparseable updatedAt is left out.
    expect(entries[3].url).toBe(`${SITE}/events/evt-2`);
    expect(entries[3].lastModified).toBeUndefined();
    expect('lastModified' in entries[3]).toBe(false);
    expect(entries[6].url).toBe(`${SITE}/events/evt-3`);
    expect(entries.every((entry) => entry.changeFrequency === 'weekly')).toBe(true);
    expect(entries.some((entry) => entry.url.includes('demo'))).toBe(false);
    expect(entries.some((entry) => entry.url.includes('invite'))).toBe(false);
    expect(entries.some((entry) => entry.url.includes('cancelled'))).toBe(false);
    expect(entries.some((entry) => entry.url.includes('ended'))).toBe(false);
  });

  it('uses the current clock when none is supplied', () => {
    const entries = eventSitemapEntries([
      makeEvent({ id: 'future', startsAt: '2999-01-01T00:00:00.000Z', endsAt: null }),
    ]);
    expect(entries).toHaveLength(3);
  });
});

describe('server event page loader', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function okResponse(data: unknown): Response {
    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  it('rejects unsafe ids without asking the API', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(getEventForPage('evt/../../secret')).resolves.toEqual({ status: 'not-found' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps a missing event to not-found', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 404 })));
    await expect(getEventForPage('evt-1')).resolves.toEqual({ status: 'not-found' });
  });

  it.each([
    ['HTTP 500', () => new Response('oops', { status: 500 })],
    ['a network failure', () => Promise.reject(new Error('connect ECONNREFUSED'))],
    [
      'a non-JSON body',
      () => new Response('<html>bad gateway</html>', { status: 200 }),
    ],
    ['a failed envelope', () => okResponse(null)],
    [
      'an unexpected payload',
      () =>
        new Response(JSON.stringify({ success: true, data: { id: 'evt-1' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    ],
  ])('reports %s as unavailable so it is never cached as a 404', async (_label, answer) => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(answer));
    await expect(getEventForPage('evt-1')).resolves.toEqual({ status: 'unavailable' });
  });

  it('fetches the event from the internal API and builds the detail shape', async () => {
    const { attendeeCount: _drop, ...withoutCount } = makeEvent({
      id: 'evt-1',
      startsAt: '2026-12-25T17:00:00.000Z',
      endsAt: null,
    });
    const payload = { ...withoutCount, attendees: [{ id: 'a1' }, { id: 'a2' }] };
    const fetchMock = vi.fn().mockResolvedValue(okResponse(payload));
    vi.stubGlobal('fetch', fetchMock);

    const result = await getEventForPage('evt-1');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.tillsamanas.test/api/v1/events/evt-1',
      expect.objectContaining({
        next: { revalidate: 60 },
        headers: { accept: 'application/json' },
        signal: expect.any(AbortSignal),
      })
    );
    expect(result).toEqual({
      status: 'ok',
      event: expect.objectContaining({ id: 'evt-1', title: 'Poetry and fika', attendeeCount: 2 }),
    });
  });

  it('keeps a numeric attendeeCount from the API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(okResponse(makeEvent({ attendeeCount: 7 }))));
    const result = await getEventForPage('evt-1');
    expect(result.status).toBe('ok');
    if (result.status === 'ok') expect(result.event.attendeeCount).toBe(7);
  });

  it('hides demo and invite-only events from the public page loader', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(okResponse(makeEvent({ isDemo: true })))
        .mockResolvedValueOnce(okResponse(makeEvent({ joinPolicy: 'INVITE_ONLY' })))
        .mockResolvedValueOnce(okResponse(makeEvent({ id: 'evt-ok' })))
        .mockResolvedValueOnce(new Response('{}', { status: 404 }))
        .mockResolvedValueOnce(new Response('oops', { status: 500 }))
    );

    await expect(loadPublicEvent('demo')).resolves.toEqual({ status: 'not-found' });
    await expect(loadPublicEvent('invite')).resolves.toEqual({ status: 'not-found' });
    await expect(loadPublicEvent('evt-ok')).resolves.toEqual({
      status: 'ok',
      event: expect.objectContaining({ id: 'evt-ok' }),
    });
    await expect(loadPublicEvent('missing')).resolves.toEqual({ status: 'not-found' });
    await expect(loadPublicEvent('down')).resolves.toEqual({ status: 'unavailable' });
  });

  it('strips private venue and details from the public page loader result', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        okResponse(
          makeEvent({
            id: 'evt-private',
            privateVenue: 'Secret door code 1234',
            privateDetails: 'Secret guest list',
          })
        )
      )
    );

    const result = await loadPublicEvent('evt-private');
    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.event.id).toBe('evt-private');
      expect(result.event).not.toHaveProperty('privateVenue');
      expect(result.event).not.toHaveProperty('privateDetails');
      expect(result.event.description).toBe('An evening of poetry.');
    }
  });
});

describe('getSitemapEvents', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const okPage = (data: unknown[], nextCursor: unknown) =>
    new Response(JSON.stringify({ success: true, pagination: { nextCursor }, data }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });

  it('follows the cursor past the first page and stops at the end', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okPage([makeEvent({ id: 'p1' })], 'cursor-2'))
      .mockResolvedValueOnce(okPage([makeEvent({ id: 'p2' })], ''));
    vi.stubGlobal('fetch', fetchMock);

    const events = await getSitemapEvents();

    expect(events.map((event) => event.id)).toEqual(['p1', 'p2']);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://api.tillsamanas.test/api/v1/events?limit=100',
      expect.objectContaining({ next: { revalidate: 60 } })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://api.tillsamanas.test/api/v1/events?limit=100&cursor=cursor-2',
      expect.objectContaining({ next: { revalidate: 60 } })
    );
  });

  it('stops on a non-string cursor and tolerates a missing data list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(okPage([makeEvent({ id: 'p1' })], 7))
    );
    expect((await getSitemapEvents()).map((event) => event.id)).toEqual(['p1']);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), { status: 200 })
      )
    );
    expect(await getSitemapEvents()).toEqual([]);
  });

  it('keeps the pages already collected when a later page fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(okPage([makeEvent({ id: 'p1' })], 'next'))
        .mockRejectedValueOnce(new Error('offline'))
    );
    expect((await getSitemapEvents()).map((event) => event.id)).toEqual(['p1']);
  });
});

describe('getFeedEvents', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const listed = (id: string) =>
    makeEvent({ id, startsAt: '2999-01-01T17:00:00.000Z', endsAt: null });
  const unlisted = (id: string) => makeEvent({ id, isDemo: true });
  const okPage = (data: unknown[], nextCursor: unknown) =>
    new Response(JSON.stringify({ success: true, pagination: { nextCursor }, data }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });

  it('follows pages until enough listed events are collected', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okPage([listed('a'), unlisted('demo')], 'cursor-2'))
      .mockResolvedValueOnce(okPage([listed('b'), listed('c')], 'cursor-3'));
    vi.stubGlobal('fetch', fetchMock);

    const events = await getFeedEvents(2);

    expect(events.map((event) => event.id)).toEqual(['a', 'demo', 'b', 'c']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://api.tillsamanas.test/api/v1/events?limit=100&cursor=cursor-2',
      expect.objectContaining({ next: { revalidate: 60 } })
    );
  });

  it('stops before the next page when the first page already has enough listed events', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okPage([listed('a'), listed('b')], 'cursor-2'));
    vi.stubGlobal('fetch', fetchMock);

    expect((await getFeedEvents(2)).map((event) => event.id)).toEqual(['a', 'b']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops at the last page when fewer listed events exist', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(okPage([listed('only')], ''));
    vi.stubGlobal('fetch', fetchMock);

    expect((await getFeedEvents(5)).map((event) => event.id)).toEqual(['only']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws on a first-page failure and never returns partial pages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('offline')));
    await expect(getFeedEvents(2)).rejects.toThrow('offline');

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(okPage([unlisted('demo')], 'cursor-2'))
        .mockRejectedValueOnce(new Error('still offline'))
    );
    await expect(getFeedEvents(2)).rejects.toThrow('still offline');
  });

  it('sends a city filter to the API for city feeds', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(okPage([listed('a')], ''));
    vi.stubGlobal('fetch', fetchMock);

    expect((await getFeedEvents(2, 'Stockholm')).map((event) => event.id)).toEqual(['a']);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.tillsamanas.test/api/v1/events?limit=100&city=Stockholm',
      expect.objectContaining({ next: { revalidate: 60 } })
    );
  });
});

describe('relatedUpcomingEvents', () => {
  const base = makeEvent({
    id: 'base',
    city: 'Stockholm',
    category: 'CULTURE',
    startsAt: '2026-12-25T17:00:00.000Z',
    endsAt: '2026-12-25T20:00:00.000Z',
  });
  const events = [
    base,
    makeEvent({ id: 'cat-soon', city: 'Malmö', category: 'CULTURE', startsAt: '2026-12-23T10:00:00.000Z', endsAt: null }),
    makeEvent({ id: 'city-soon', city: 'Stockholm', category: 'SPORTS', startsAt: '2026-12-24T10:00:00.000Z', endsAt: null }),
    makeEvent({ id: 'city-later', city: 'Stockholm', category: 'GAMES', startsAt: '2026-12-26T10:00:00.000Z', endsAt: null }),
    makeEvent({ id: 'unrelated', city: 'Malmö', category: 'FIKA', startsAt: '2026-12-23T12:00:00.000Z', endsAt: null }),
    makeEvent({ id: 'cancelled', city: 'Stockholm', category: 'CULTURE', startsAt: '2026-12-23T10:00:00.000Z', endsAt: null, cancelledAt: '2026-12-21T10:00:00.000Z' }),
    makeEvent({ id: 'ended', city: 'Stockholm', category: 'CULTURE', startsAt: '2026-12-20T10:00:00.000Z', endsAt: null }),
    makeEvent({ id: 'demo', city: 'Stockholm', category: 'CULTURE', startsAt: '2026-12-23T10:00:00.000Z', endsAt: null, isDemo: true }),
    makeEvent({ id: 'invite', city: 'Stockholm', category: 'CULTURE', startsAt: '2026-12-23T10:00:00.000Z', endsAt: null, joinPolicy: 'INVITE_ONLY' }),
  ];

  it('returns up to three upcoming events from the same city or category, soonest first', () => {
    expect(relatedUpcomingEvents(base, events, 3, NOW).map((event) => event.id)).toEqual([
      'cat-soon',
      'city-soon',
      'city-later',
    ]);
    expect(relatedUpcomingEvents(base, events, 2, NOW).map((event) => event.id)).toEqual([
      'cat-soon',
      'city-soon',
    ]);
    expect(relatedUpcomingEvents(base, events, 3, NOW)).toHaveLength(3);
  });

  it('matches by category when the event has no city', () => {
    expect(
      relatedUpcomingEvents(
        { id: 'no-city', city: '', category: 'GAMES' },
        events,
        3,
        NOW
      ).map((event) => event.id)
    ).toEqual(['city-later']);
  });
});

describe('EventPageView', () => {
  beforeEach(() => {
    stubGuestBoundary({ events: [makeEvent()] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the full English event page and opens the join modal from its CTA', async () => {
    const event = makeEvent({
      hostName: 'Sara',
      priceSEK: 50,
      isFree: false,
      persianTitle: 'شب شعر',
      // Far enough ahead that the share kit stays visible whenever the suite runs.
      startsAt: '2027-06-15T17:00:00.000Z',
      endsAt: '2027-06-15T21:00:00.000Z',
      description: 'Line one\nLine two',
    });
    const view = await renderWithApp(<EventPageView event={event} lang="en" />, {
      pathname: '/en/events/e1',
    });

    expect(screen.getByRole('heading', { level: 1, name: 'Poetry and fika' })).toBeInTheDocument();
    const subtitle = screen.getByText('شب شعر');
    expect(subtitle).toHaveAttribute('lang', 'fa');
    expect(subtitle).toHaveAttribute('dir', 'rtl');

    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/en');
    expect(within(nav).getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/en/events');
    expect(within(nav).getByText('Poetry and fika')).toHaveAttribute('aria-current', 'page');

    expect(screen.getByText('When')).toBeInTheDocument();
    expect(
      screen.getByText(
        `${formatEventDate(event.startsAt, 'en')} – ${formatEventTime(event.endsAt, 'en')}`
      )
    ).toBeInTheDocument();
    expect(screen.getByText('Where')).toBeInTheDocument();
    expect(screen.getByText('Södermalm, Stockholm')).toBeInTheDocument();
    expect(screen.getByText('Host')).toBeInTheDocument();
    expect(screen.getByText('Sara')).toBeInTheDocument();
    expect(screen.getByText('Price')).toBeInTheDocument();
    expect(screen.getByText('50 kr')).toBeInTheDocument();
    expect(screen.getByText('Attending')).toBeInTheDocument();
    expect(screen.getByText('3 attending')).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 2, name: 'About this event' })).toBeInTheDocument();
    expect(screen.getByText(/Line one\s+Line two/, { selector: 'section > p' })).toBeInTheDocument();
    const image = screen.getByAltText('Poetry and fika — Södermalm, Stockholm');
    expect(image).toBeInTheDocument();
    expect(screen.getByText('Culture & Art')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to events' })).toHaveAttribute(
      'href',
      '/en/events'
    );

    // Contextual links to the matching city page and the related guides.
    expect(
      screen.getByRole('heading', { level: 2, name: 'More in the city and guides' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Upcoming events in Stockholm' })).toHaveAttribute(
      'href',
      '/en/cities/stockholm'
    );
    expect(screen.getByRole('link', { name: 'Iranian events in Stockholm' })).toHaveAttribute(
      'href',
      '/en/guides/iranian-events-stockholm'
    );
    expect(screen.getByRole('link', { name: 'How to host a safe meetup' })).toHaveAttribute(
      'href',
      '/en/guides/host-a-safe-meetup'
    );
    expect(screen.getByRole('link', { name: 'All guides' })).toHaveAttribute('href', '/en/guides');
    expect(screen.queryByRole('link', { name: 'Fika planning' })).toBeNull();

    // Upcoming public events carry the sharing kit with ready-made captions and one-click channels.
    const share = screen.getByRole('region', { name: 'Share this event' });
    expect(within(share).getByText(`${SITE}/en/events/e1`)).toBeInTheDocument();
    expect(within(share).getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
    expect(
      within(share).getByRole('button', { name: 'Copy caption: Persian' })
    ).toBeInTheDocument();
    expect(share.querySelector('p[lang="fa"]')?.textContent).toBe(eventShareCaptions(event).fa);
    expect(within(share).getByRole('link', { name: 'Telegram' })).toHaveAttribute(
      'href',
      eventShareTargets(event, 'en').telegram
    );
    expect(within(share).getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      eventShareTargets(event, 'en').whatsapp
    );
    expect(within(share).getByRole('link', { name: 'Phone' })).toHaveAttribute(
      'href',
      eventShareTargets(event, 'en').phone
    );

    fireEvent.click(screen.getByRole('button', { name: 'Join' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    view.unmount();
  });

  it.each([
    [
      'fa',
      {
        nav: 'مسیر صفحه',
        home: 'خانه',
        events: 'ایونت‌ها',
        join: 'شرکت می‌کنم',
        free: 'رایگان',
        host: 'میزبان',
        fallback: 'هنوز توضیحی برای این رویداد ثبت نشده است.',
        hostName: 'تیل‌ساماناس',
        back: 'بازگشت به فهرست ایونت‌ها',
        homeHref: '/',
        eventsHref: '/events',
        exploreTitle: 'بیشتر در شهر و راهنماها',
        guidesTitle: 'راهنماهای مرتبط',
        cityLink: 'ایونت‌های پیش رو در استکهلم',
        cityHref: '/cities/stockholm',
        guideLabel: 'ایونت‌های ایرانیان استکهلم',
        guideHref: '/guides/iranian-events-stockholm',
        allGuides: 'همهٔ راهنماها',
        allGuidesHref: '/guides',
      },
    ],
    [
      'sv',
      {
        nav: 'Brödsmulor',
        home: 'Hem',
        events: 'Evenemang',
        join: 'Gå med',
        free: 'Gratis',
        host: 'Värd',
        fallback: 'Ingen beskrivning har lagts till för det här evenemanget än.',
        hostName: 'Tillsamanas',
        back: 'Tillbaka till evenemangen',
        homeHref: '/sv',
        eventsHref: '/sv/events',
        exploreTitle: 'Mer i staden och guider',
        guidesTitle: 'Relaterade guider',
        cityLink: 'Kommande evenemang i Stockholm',
        cityHref: '/sv/cities/stockholm',
        guideLabel: 'Iranska evenemang i Stockholm',
        guideHref: '/sv/guides/iranian-events-stockholm',
        allGuides: 'Alla guider',
        allGuidesHref: '/sv/guides',
      },
    ],
  ] as const)('renders the %s event page with localized copy and bare image/host fallbacks', async (lang, copy) => {
    const event = makeEvent({
      title: 'Fika night',
      persianTitle: 'Fika night',
      description: '   ',
      hostName: '  ',
      category: '',
      imageUrl: '  ',
      priceSEK: 0,
      isFree: true,
    });
    const view = await renderWithApp(<EventPageView event={event} lang={lang} />, {
      pathname: copy.eventsHref.replace('/events', '/events/e1'),
    });

    expect(screen.getByRole('navigation', { name: copy.nav })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.home })).toHaveAttribute('href', copy.homeHref);
    expect(screen.getAllByRole('link', { name: copy.events })[0]).toHaveAttribute(
      'href',
      copy.eventsHref
    );
    expect(screen.getByRole('button', { name: copy.join })).toBeInTheDocument();
    expect(screen.getByText(copy.free)).toBeInTheDocument();
    expect(screen.getByText(copy.host)).toBeInTheDocument();
    expect(screen.getByText(copy.hostName)).toBeInTheDocument();
    expect(screen.getByText(copy.fallback)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.back })).toHaveAttribute('href', copy.eventsHref);
    expect(screen.getByRole('heading', { level: 2, name: copy.exploreTitle })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: copy.guidesTitle })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.cityLink })).toHaveAttribute(
      'href',
      copy.cityHref
    );
    expect(screen.getByRole('link', { name: copy.guideLabel })).toHaveAttribute(
      'href',
      copy.guideHref
    );
    expect(screen.getByRole('link', { name: copy.allGuides })).toHaveAttribute(
      'href',
      copy.allGuidesHref
    );
    // No duplicate Persian subtitle and no cover wrapper without an image.
    expect(screen.getAllByText('Fika night')).toHaveLength(2);
    expect(view.container.querySelector('img')).toBeNull();
    view.unmount();
  });

  it('omits the category stamp when the event has no category label', async () => {
    const view = await renderWithApp(<EventPageView event={makeEvent({ category: '' })} lang="en" />);
    expect(screen.getByAltText('Poetry and fika — Södermalm, Stockholm')).toBeInTheDocument();
    expect(screen.queryByText('Culture & Art')).toBeNull();
    view.unmount();
  });

  it.each([
    ['fa', 'رویدادهای پیش‌روی مرتبط'],
    ['sv', 'Relaterade kommande evenemang'],
    ['en', 'Related upcoming events'],
  ] as const)('renders related upcoming events on a cancelled %s page', async (lang, title) => {
    const related = [
      makeEvent({
        id: 'related-1',
        title: 'Related Fika',
        city: 'Stockholm',
        startsAt: '2026-12-28T17:00:00.000Z',
        endsAt: null,
      }),
    ];
    const view = await renderWithApp(
      <EventPageView
        event={makeEvent({ id: 'cancelled', cancelledAt: '2026-12-21T08:00:00.000Z' })}
        lang={lang}
        relatedEvents={related}
      />,
      { pathname: lang === 'fa' ? '/events/cancelled' : `/${lang}/events/cancelled` }
    );
    expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Related Fika/ });
    expect(link).toHaveAttribute(
      'href',
      lang === 'fa' ? '/events/related-1' : `/${lang}/events/related-1`
    );
    expect(within(link).getByText('Södermalm, Stockholm')).toBeInTheDocument();
    view.unmount();
  });

  it('omits the related events section when there are no related events', async () => {
    const view = await renderWithApp(<EventPageView event={makeEvent()} lang="en" />, {
      pathname: '/en/events/e1',
    });
    expect(screen.queryByRole('heading', { name: 'Related upcoming events' })).toBeNull();
    view.unmount();
  });

  it('shows a live stamp for an event inside its time window', async () => {
    const live = makeEvent({
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    });
    const view = await renderWithApp(<EventPageView event={live} lang="en" />);
    expect(screen.getByText('Happening now')).toBeInTheDocument();
    view.unmount();
  });

  it('shows the cancelled notice with its reason and no join CTA', async () => {
    const cancelled = makeEvent({
      cancelledAt: '2026-12-21T08:00:00.000Z',
      cancelledReason: 'Host is ill',
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    });
    const view = await renderWithApp(<EventPageView event={cancelled} lang="en" />);
    const article = screen.getByRole('article');
    expect(within(article).getByRole('alert')).toHaveTextContent(
      'The host cancelled this event. It will not take place. — Host is ill'
    );
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
    // A cancelled event is never advertised as happening now or shared, but
    // visitors still get the matching city page and related guides.
    expect(screen.queryByText('Happening now')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Share this event' })).toBeNull();
    expect(screen.getByRole('region', { name: 'More in the city and guides' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Upcoming events in Stockholm' })).toHaveAttribute(
      'href',
      '/en/cities/stockholm'
    );
    expect(screen.getByRole('link', { name: 'How to host a safe meetup' })).toHaveAttribute(
      'href',
      '/en/guides/host-a-safe-meetup'
    );
    view.unmount();

    const { cancelledReason: _drop, ...withoutReason } = cancelled;
    const plain = await renderWithApp(<EventPageView event={withoutReason as EventItem} lang="en" />);
    expect(within(screen.getByRole('article')).getByRole('alert')).toHaveTextContent(
      'The host cancelled this event. It will not take place.'
    );
    plain.unmount();
  });

  it('shows an ended notice instead of the join CTA', async () => {
    const ended = makeEvent({
      startsAt: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
      endsAt: new Date(Date.now() - 60 * 60_000).toISOString(),
    });
    const view = await renderWithApp(<EventPageView event={ended} lang="en" />);
    expect(within(screen.getByRole('article')).getByRole('status')).toHaveTextContent(
      'This event has ended.'
    );
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Share this event' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Upcoming events in Stockholm' })).toHaveAttribute(
      'href',
      '/en/cities/stockholm'
    );
    expect(screen.getByRole('link', { name: 'Iranian events in Stockholm' })).toHaveAttribute(
      'href',
      '/en/guides/iranian-events-stockholm'
    );
    view.unmount();
  });

  it('adds fika and Uppsala guide links and hides the city link for cities without a hub page', async () => {
    const lundFika = makeEvent({ city: 'Lund', category: 'FIKA' });
    const view = await renderWithApp(<EventPageView event={lundFika} lang="en" />);
    expect(screen.getByRole('link', { name: 'Fika planning' })).toHaveAttribute(
      'href',
      '/en/guides/fika-planning'
    );
    expect(screen.getByRole('link', { name: 'How to host a safe meetup' })).toHaveAttribute(
      'href',
      '/en/guides/host-a-safe-meetup'
    );
    expect(screen.queryByRole('link', { name: /Upcoming events in/ })).toBeNull();
    view.unmount();

    const uppsala = makeEvent({ city: 'Uppsala', category: 'SPORTS' });
    const uppsalaView = await renderWithApp(<EventPageView event={uppsala} lang="en" />);
    expect(screen.getByRole('link', { name: 'Upcoming events in Uppsala' })).toHaveAttribute(
      'href',
      '/en/cities/uppsala'
    );
    expect(screen.getByRole('link', { name: 'Iranian events in Uppsala' })).toHaveAttribute(
      'href',
      '/en/guides/iranian-events-uppsala'
    );
    expect(screen.queryByRole('link', { name: 'Student life in Sweden' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Fika planning' })).toBeNull();
    uppsalaView.unmount();

    const goteborg = makeEvent({ city: 'Göteborg', category: 'PARTY' });
    const goteborgView = await renderWithApp(<EventPageView event={goteborg} lang="en" />);
    expect(screen.getByRole('link', { name: 'Iranian events in Gothenburg' })).toHaveAttribute(
      'href',
      '/en/guides/iranian-events-goteborg'
    );
    goteborgView.unmount();

    const malmo = makeEvent({ city: 'Malmö', category: 'FIKA' });
    const malmoView = await renderWithApp(<EventPageView event={malmo} lang="en" />);
    expect(screen.getByRole('link', { name: 'Iranian events in Malmö' })).toHaveAttribute(
      'href',
      '/en/guides/iranian-events-malmo'
    );
    expect(screen.getByRole('link', { name: 'Fika planning' })).toHaveAttribute(
      'href',
      '/en/guides/fika-planning'
    );
    malmoView.unmount();
  });
});

describe('EventPageActions', () => {
  beforeEach(() => {
    stubGuestBoundary({ events: [makeEvent()] });
  });

  it('asks to join when the host approves requests', async () => {
    const view = await renderWithApp(
      <EventPageActions event={makeEvent({ joinPolicy: 'APPROVAL' })} lang="en" />
    );
    expect(screen.getByRole('button', { name: 'Request to join' })).toBeInTheDocument();
    expect(screen.getByText('The host reviews and approves your request.')).toBeInTheDocument();
    view.unmount();
  });

  it('shows the going state for a member who already joined', async () => {
    const view = await renderWithApp(
      <EventPageActions event={makeEvent({ isGoing: true })} lang="sv" />
    );
    expect(screen.getByRole('button', { name: 'Kommer ✓' })).toBeInTheDocument();
    expect(screen.queryByText(/Värden granskar/)).toBeNull();
    view.unmount();
  });

  it('waits for the modal lazy chunk before asserting its heading', async () => {
    const event = makeEvent({ title: 'Nowruz Fika' });
    const view = await renderWithApp(<EventPageActions event={event} lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByText('Nowruz Fika')).toBeInTheDocument());
    view.unmount();
  });

  it.each([
    ['fa', 'افزودن به تقویم (ICS)'],
    ['sv', 'Lägg till i kalendern (ICS)'],
    ['en', 'Add to calendar (ICS)'],
  ] as const)('lets a guest download the event calendar in %s', async (lang, label) => {
    const event = makeEvent({ id: 'evt-cal' });
    const download = vi.spyOn(api, 'downloadEventCalendar').mockResolvedValue({
      blob: new Blob(['BEGIN:VCALENDAR']),
      filename: 'evt.ics',
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:ics'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
    const view = await renderWithApp(<EventPageActions event={event} lang={lang} />);
    const button = screen.getByRole('button', { name: label });
    expect(button).toBeEnabled();

    vi.useFakeTimers();
    try {
      fireEvent.click(button);
      await act(async () => {});
      expect(download).toHaveBeenCalledWith('evt-cal', lang);
      expect(button).toBeEnabled();
      expect(URL.createObjectURL).toHaveBeenCalled();
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:ics');
      expect(screen.queryByText(EVENT_CALENDAR_LABELS[lang].error)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
    view.unmount();
  });

  it.each([
    ['fa', 'افزودن به تقویم (ICS)', 'دریافت فایل تقویم ناموفق بود. دوباره تلاش کنید.'],
    ['sv', 'Lägg till i kalendern (ICS)', 'Kunde inte hämta kalenderfilen. Försök igen.'],
    ['en', 'Add to calendar (ICS)', 'Could not download the calendar file. Please try again.'],
  ] as const)('shows the localized calendar error when the download fails in %s', async (lang, label, error) => {
    const event = makeEvent({ id: 'evt-cal' });
    const download = vi.spyOn(api, 'downloadEventCalendar').mockResolvedValueOnce(null);
    const missing = await renderWithApp(<EventPageActions event={event} lang={lang} />);
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(await screen.findByText(error)).toHaveAttribute('role', 'alert');
    missing.unmount();

    download.mockRejectedValueOnce(new Error('offline'));
    const failed = await renderWithApp(<EventPageActions event={event} lang={lang} />);
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(await screen.findByText(error)).toHaveAttribute('role', 'alert');
    failed.unmount();
  });

  it('uses persianTitle as h1 on Persian event pages and shows the English title below', async () => {
    const bilingual = makeEvent({
      id: 'evt-fa-h1',
      title: 'Stockholm Fika',
      persianTitle: 'دورهمی فیکا در استکهلم',
    });
    const view = await renderWithApp(<EventPageView event={bilingual} lang="fa" />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'دورهمی فیکا در استکهلم' })
    ).toBeInTheDocument();
    expect(screen.getByText('Stockholm Fika')).toHaveAttribute('dir', 'ltr');
    view.unmount();

    const mono = makeEvent({ id: 'evt-fa-mono', title: 'دورهمی فیکا', persianTitle: undefined });
    const viewMono = await renderWithApp(<EventPageView event={mono} lang="fa" />);
    expect(screen.getByRole('heading', { level: 1, name: 'دورهمی فیکا' })).toBeInTheDocument();
    viewMono.unmount();
  });
});
