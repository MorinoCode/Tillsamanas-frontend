import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notFound } from 'next/navigation';
import PersianEventPage, {
  generateMetadata as persianMetadata,
} from '@/app/(fa)/events/[id]/page';
import LocalizedEventPage, {
  generateMetadata as localeMetadata,
} from '@/app/[locale]/events/[id]/page';
import PersianNotFoundBoundary from '@/app/(fa)/events/[id]/not-found';
import LocaleNotFoundBoundary from '@/app/[locale]/events/[id]/not-found';
import { EVENT_NOT_FOUND_METADATA } from '@/lib/eventPages';
import type { EventItem } from '@/lib/types';
import { makeEvent, renderWithApp } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

const serverApi = vi.hoisted(() => ({
  loadPublicEvent: vi.fn(),
  getInitialEvents: vi.fn(),
  getEventForPage: vi.fn(),
  getSitemapEvents: vi.fn(),
}));
vi.mock('@/lib/serverApi', () => serverApi);

const headersMock = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('next/headers', () => ({
  headers: vi.fn(async () => headersMock),
}));

function event(overrides: Partial<EventItem> = {}): EventItem {
  return makeEvent({
    id: 'evt-1',
    title: 'Nowruz Fika',
    description: 'Spring gathering.',
    ...overrides,
  });
}

describe('Persian event page route', () => {
  beforeEach(() => {
    stubGuestBoundary({ events: [event()] });
    serverApi.loadPublicEvent.mockReset();
    serverApi.getSitemapEvents.mockReset();
    serverApi.getSitemapEvents.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds event metadata, or the 404 metadata when the event is missing', async () => {
    serverApi.loadPublicEvent.mockResolvedValueOnce({ status: 'ok', event: event() });
    const meta = await persianMetadata({ params: Promise.resolve({ id: 'evt-1' }) });
    expect(meta.title).toBe('Nowruz Fika | Tillsamanas');
    expect(meta.alternates).toEqual(
      expect.objectContaining({ canonical: '/events/evt-1' })
    );

    serverApi.loadPublicEvent.mockResolvedValueOnce({ status: 'not-found' });
    expect(await persianMetadata({ params: Promise.resolve({ id: 'missing' }) })).toBe(
      EVENT_NOT_FOUND_METADATA
    );

    serverApi.loadPublicEvent.mockResolvedValueOnce({ status: 'unavailable' });
    expect(await persianMetadata({ params: Promise.resolve({ id: 'evt-1' }) })).toBe(
      EVENT_NOT_FOUND_METADATA
    );
  });

  it('renders the server HTML with Event and Breadcrumb JSON-LD in Persian', async () => {
    serverApi.loadPublicEvent.mockResolvedValue({ status: 'ok', event: event() });
    const element = await PersianEventPage({ params: Promise.resolve({ id: 'evt-1' }) });
    const view = await renderWithApp(element, { pathname: '/events/evt-1' });

    expect(screen.getByRole('heading', { level: 1, name: 'Nowruz Fika' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'شرکت می‌کنم' })).toBeInTheDocument();
    const script = view.container.querySelector('script[type="application/ld+json"]');
    const graph = JSON.parse(script?.textContent ?? '{}') as {
      '@graph': Array<Record<string, unknown>>;
    };
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'Event',
      'BreadcrumbList',
    ]);
    expect(graph['@graph'][1].url).toBe('https://tillsamanas.test/events/evt-1');
    view.unmount();
  });

  it('calls notFound() for a missing public event', async () => {
    serverApi.loadPublicEvent.mockResolvedValue({ status: 'not-found' });
    await expect(
      PersianEventPage({ params: Promise.resolve({ id: 'evt-1' }) })
    ).resolves.toBeUndefined();
    expect(notFound).toHaveBeenCalled();
  });

  it('throws on an API outage instead of rendering a 404', async () => {
    serverApi.loadPublicEvent.mockResolvedValue({ status: 'unavailable' });
    await expect(
      PersianEventPage({ params: Promise.resolve({ id: 'evt-1' }) })
    ).rejects.toThrow('Event details are temporarily unavailable.');
  });

  it('renders the Persian 404 boundary directly', () => {
    render(<PersianNotFoundBoundary />);
    expect(screen.getByRole('heading', { name: 'این صفحه در تقویم ما نیست' })).toBeInTheDocument();
  });
});

describe('localized event page route', () => {
  beforeEach(() => {
    stubGuestBoundary({ events: [event()] });
    serverApi.loadPublicEvent.mockReset();
    serverApi.getSitemapEvents.mockReset();
    serverApi.getSitemapEvents.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds localized metadata for sv/en and the 404 metadata for bad input', async () => {
    serverApi.loadPublicEvent.mockResolvedValueOnce({ status: 'ok', event: event() });
    const sv = await localeMetadata({ params: Promise.resolve({ locale: 'sv', id: 'evt-1' }) });
    expect(sv.alternates).toEqual(expect.objectContaining({ canonical: '/sv/events/evt-1' }));

    serverApi.loadPublicEvent.mockResolvedValueOnce({ status: 'not-found' });
    expect(
      await localeMetadata({ params: Promise.resolve({ locale: 'en', id: 'missing' }) })
    ).toBe(EVENT_NOT_FOUND_METADATA);

    expect(
      await localeMetadata({ params: Promise.resolve({ locale: 'de', id: 'evt-1' }) })
    ).toBe(EVENT_NOT_FOUND_METADATA);
    expect(serverApi.loadPublicEvent).toHaveBeenCalledTimes(2);
  });

  it('renders the localized server HTML for an English event', async () => {
    serverApi.loadPublicEvent.mockResolvedValue({ status: 'ok', event: event() });
    const element = await LocalizedEventPage({
      params: Promise.resolve({ locale: 'en', id: 'evt-1' }),
    });
    const view = await renderWithApp(element, { pathname: '/en/events/evt-1' });

    expect(screen.getByRole('heading', { level: 1, name: 'Nowruz Fika' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join' })).toBeInTheDocument();
    const script = view.container.querySelector('script[type="application/ld+json"]');
    expect(script?.textContent).toContain('"url":"https://tillsamanas.test/en/events/evt-1"');
    expect(script?.textContent).toContain('"name":"Events"');
    view.unmount();
  });

  it('calls notFound() for an unsupported locale or missing event', async () => {
    serverApi.loadPublicEvent.mockResolvedValue({ status: 'not-found' });
    await expect(
      LocalizedEventPage({ params: Promise.resolve({ locale: 'de', id: 'evt-1' }) })
    ).resolves.toBeUndefined();
    expect(serverApi.loadPublicEvent).not.toHaveBeenCalled();

    await expect(
      LocalizedEventPage({ params: Promise.resolve({ locale: 'sv', id: 'missing' }) })
    ).resolves.toBeUndefined();
    expect(notFound).toHaveBeenCalledTimes(2);
  });

  it('throws on an API outage instead of rendering a 404', async () => {
    serverApi.loadPublicEvent.mockResolvedValue({ status: 'unavailable' });
    await expect(
      LocalizedEventPage({ params: Promise.resolve({ locale: 'sv', id: 'evt-1' }) })
    ).rejects.toThrow('Event details are temporarily unavailable.');
  });
});

describe('locale not-found boundaries', () => {
  afterEach(() => {
    headersMock.get.mockReset();
  });

  it.each([
    ['en', 'This page is not on our calendar'],
    ['sv', 'Den här sidan finns inte i vår kalender'],
  ])('renders the %s 404 copy from the request language header', async (lang, heading) => {
    headersMock.get.mockImplementation((name: string) =>
      name === 'x-tillsamanas-locale' ? lang : null
    );
    const element = await LocaleNotFoundBoundary();
    const view = await renderWithApp(element, { pathname: `/${lang}/events/missing` });
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    view.unmount();
  });

  it('falls back to Persian when the header is missing or unsupported', async () => {
    headersMock.get.mockReturnValue(null);
    const missing = await LocaleNotFoundBoundary();
    const first = await renderWithApp(missing);
    expect(
      screen.getByRole('heading', { name: 'این صفحه در تقویم ما نیست' })
    ).toBeInTheDocument();
    first.unmount();

    headersMock.get.mockReturnValue('de');
    const unsupported = await LocaleNotFoundBoundary();
    const second = await renderWithApp(unsupported);
    expect(
      screen.getByRole('heading', { name: 'این صفحه در تقویم ما نیست' })
    ).toBeInTheDocument();
    second.unmount();
  });
});
