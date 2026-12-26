import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/og/events/[id]/[lang]/route';
import {
  EVENT_CARD_BRAND,
  eventCardContent,
  eventCardImage,
  eventCardPath,
} from '@/lib/eventCard';
import { eventCardElement } from '@/lib/eventCardArt';
import type { Language } from '@/lib/i18n';
import { LANGUAGES } from '@/lib/routes';
import { formatEventDate } from '@/lib/time';
import { makeEvent } from './support/harness';

const ogMock = vi.hoisted(() => ({
  calls: [] as Array<{
    element: React.ReactElement;
    options: {
      width: number;
      height: number;
      fonts: Array<{
        name: string;
        data: ArrayBuffer;
        weight: number;
        style: string;
      }>;
    };
  }>,
}));

vi.mock('next/og', () => ({
  ImageResponse: function ImageResponse(element: React.ReactElement, options: unknown) {
    ogMock.calls.push({
      element,
      options: options as (typeof ogMock.calls)[number]['options'],
    });
    return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
      status: 200,
      headers: { 'content-type': 'image/png' },
    });
  },
}));

const serverApi = vi.hoisted(() => ({ loadPublicEvent: vi.fn() }));
vi.mock('@/lib/serverApi', () => serverApi);

const STARTS_AT = '2026-12-25T17:00:00.000Z';

describe('eventCardContent', () => {
  it('builds the English card from the event title, date, city and brand', () => {
    const event = makeEvent({
      id: 'evt-1',
      title: '  Yalda   Night  ',
      startsAt: STARTS_AT,
      city: 'Stockholm',
    });
    expect(eventCardContent(event, 'en')).toEqual({
      title: 'Yalda Night',
      meta: `${formatEventDate(STARTS_AT, 'en')} · Stockholm`,
      titleSize: 62,
      titleBreak: 'normal',
      brand: 'Tillsamanas',
      brandLabel: 'Tillsamanas',
      brandSecondary: '',
      domain: 'tillsamanas.se',
      rtl: false,
    });
  });

  it('uses the Persian title, brand and right-to-left layout on the Persian card', () => {
    const event = makeEvent({
      title: 'Yalda Night',
      persianTitle: '  شب یلدا  ',
      startsAt: STARTS_AT,
      city: 'Stockholm',
    });
    const content = eventCardContent(event, 'fa');
    expect(content.title).toBe('شب یلدا');
    expect(content.meta).toBe(`${formatEventDate(STARTS_AT, 'fa')} · Stockholm`);
    expect(content.brand).toBe(EVENT_CARD_BRAND);
    expect(content.brandLabel).toBe('تیل‌ساماناس');
    expect(content.brandSecondary).toBe('Tillsamanas');
    expect(content.rtl).toBe(true);
    expect(content.titleSize).toBe(62);
  });

  it('falls back to the main title and keeps the city for Swedish and blank Persian titles', () => {
    const persianFallback = eventCardContent(
      makeEvent({ title: 'Fika', persianTitle: '   ', city: 'Lund', startsAt: STARTS_AT }),
      'fa'
    );
    expect(persianFallback.title).toBe('Fika');
    expect(persianFallback.meta).toBe(`${formatEventDate(STARTS_AT, 'fa')} · Lund`);

    const swedish = eventCardContent(
      makeEvent({ title: 'Fika', persianTitle: 'فیکا', city: 'Malmö', startsAt: STARTS_AT }),
      'sv'
    );
    expect(swedish).toMatchObject({
      title: 'Fika',
      meta: `${formatEventDate(STARTS_AT, 'sv')} · Malmö`,
      brandLabel: 'Tillsamanas',
      brandSecondary: '',
      rtl: false,
      titleSize: 62,
    });
  });

  it('truncates long titles at a word boundary, handles unbroken text and picks the smaller title size', () => {
    const words = Array.from({ length: 30 }, (_, index) => `word${index + 1}`).join(' ');
    const spaced = eventCardContent(makeEvent({ title: words }), 'en');
    expect(spaced.title.length).toBeLessThanOrEqual(84);
    expect(spaced.title.endsWith('…')).toBe(true);
    expect(spaced.title).not.toContain('word30');
    expect(spaced.title).toContain('word1');
    expect(spaced.titleSize).toBe(48);

    expect(spaced.titleBreak).toBe('normal');

    const unbroken = eventCardContent(makeEvent({ title: 'x'.repeat(200) }), 'en');
    expect(unbroken.title).toBe(`${'x'.repeat(83)}…`);
    expect(unbroken.titleSize).toBe(48);
    expect(unbroken.titleBreak).toBe('break-all');

    const exact = eventCardContent(makeEvent({ title: 'y'.repeat(84) }), 'en');
    expect(exact.title).toBe('y'.repeat(84));
    expect(exact.titleSize).toBe(48);

    const boundary = eventCardContent(makeEvent({ title: 'z'.repeat(52) }), 'en');
    expect(boundary.title).toBe('z'.repeat(52));
    expect(boundary.titleSize).toBe(62);
  });

  it('leaves the meta row empty when the event has no date or city', () => {
    const content = eventCardContent(
      makeEvent({ title: '   ', startsAt: '', city: '   ' }),
      'en'
    );
    expect(content.title).toBe('');
    expect(content.meta).toBe('');
    expect(content.titleSize).toBe(62);
  });
});

describe('eventCardPath and eventCardImage', () => {
  it('builds the localized card path and the 1200×630 PNG metadata image', () => {
    expect(eventCardPath('fa', 'evt-1')).toBe('/og/events/evt-1/fa');
    expect(eventCardPath('en', 'evt/2 x')).toBe('/og/events/evt%2F2%20x/en');

    const event = makeEvent({
      id: 'evt/2 x',
      title: 'Yalda Night',
      startsAt: STARTS_AT,
      city: 'Stockholm',
    });
    for (const lang of LANGUAGES as Language[]) {
      expect(eventCardImage(event, lang)).toEqual({
        url: `/og/events/evt%2F2%20x/${lang}`,
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: `Yalda Night — ${formatEventDate(STARTS_AT, lang)} · Stockholm`,
      });
    }

    // The alt text follows the same localized title, date and city as the card.
    const persian = makeEvent({
      id: 'evt-fa',
      title: 'Yalda Night',
      persianTitle: 'شب یلدا',
      startsAt: STARTS_AT,
      city: 'Stockholm',
    });
    expect(eventCardImage(persian, 'fa').alt).toBe(
      `شب یلدا — ${formatEventDate(STARTS_AT, 'fa')} · Stockholm`
    );
    expect(
      eventCardImage(makeEvent({ title: '   ', startsAt: STARTS_AT, city: 'Stockholm' }), 'en').alt
    ).toBe(`${formatEventDate(STARTS_AT, 'en')} · Stockholm`);
    expect(
      eventCardImage(makeEvent({ title: '   ', startsAt: '', city: '   ' }), 'sv').alt
    ).toBe('Tillsamanas');

    // An event edit token changes the card URL before the one-hour cache ends.
    const updated = makeEvent({
      id: 'evt-1',
      title: 'Yalda Night',
      updatedAt: '2026-12-22T10:00:00.000Z',
    });
    for (const lang of LANGUAGES as Language[]) {
      expect(eventCardImage(updated, lang).url).toBe(
        `/og/events/evt-1/${lang}?v=2026-12-22T10%3A00%3A00.000Z`
      );
    }
    expect(eventCardImage(makeEvent({ id: 'evt-2', updatedAt: '   ' }), 'en').url).toBe(
      '/og/events/evt-2/en'
    );
  });
});

describe('eventCardElement', () => {
  it('draws the title, date, city and brand from left to right in English', () => {
    const event = makeEvent({ title: 'Yalda Night', startsAt: STARTS_AT, city: 'Stockholm' });
    const view = render(eventCardElement(eventCardContent(event, 'en')));
    const card = view.container.firstElementChild as HTMLElement;

    expect(card).toHaveStyle({ width: '1200px', height: '630px', flexDirection: 'row' });
    expect(screen.getByText('Yalda Night')).toHaveStyle({
      fontSize: '62px',
      wordBreak: 'normal',
    });
    expect(
      screen.getByText(`${formatEventDate(STARTS_AT, 'en')} · Stockholm`)
    ).toBeInTheDocument();
    expect(screen.getAllByText('Tillsamanas')).toHaveLength(2);
    expect(screen.getByText('tillsamanas.se')).toBeInTheDocument();
    view.unmount();
  });

  it('mirrors the row and adds the Latin wordmark on the Persian card', () => {
    const event = makeEvent({
      title: 'Yalda Night',
      persianTitle: 'شب یلدا',
      startsAt: STARTS_AT,
      city: 'Stockholm',
    });
    const view = render(eventCardElement(eventCardContent(event, 'fa')));
    const card = view.container.firstElementChild as HTMLElement;

    expect(card).toHaveStyle({ flexDirection: 'row-reverse' });
    expect(screen.getByText('شب یلدا')).toHaveStyle({ fontSize: '62px' });
    expect(screen.getByText('تیل‌ساماناس')).toBeInTheDocument();
    expect(screen.getAllByText('Tillsamanas')).toHaveLength(2);
    expect(
      screen.getByText(`${formatEventDate(STARTS_AT, 'fa')} · Stockholm`)
    ).toBeInTheDocument();
    view.unmount();
  });

  it('omits the meta row when there is no date or city and uses the smaller title', () => {
    const event = makeEvent({
      title: 'A very long midsummer gathering with music, poetry, fika and new friends',
      startsAt: '',
      city: '  ',
    });
    const view = render(eventCardElement(eventCardContent(event, 'en')));

    expect(screen.queryByText('·')).toBeNull();
    expect(screen.getByText(/^A very long midsummer/)).toHaveStyle({
      fontSize: '48px',
      wordBreak: 'normal',
    });
    view.unmount();

    const unbroken = render(
      eventCardElement(eventCardContent(makeEvent({ title: 'x'.repeat(200) }), 'en'))
    );
    expect(screen.getByText(`${'x'.repeat(83)}…`)).toHaveStyle({ wordBreak: 'break-all' });
    unbroken.unmount();
  });
});

describe('event card image route', () => {
  const request = () => new Request('https://tillsamanas.test/og/events/evt-1/en');
  const context = (id: string, lang: string) => ({ params: Promise.resolve({ id, lang }) });

  beforeEach(() => {
    serverApi.loadPublicEvent.mockReset();
    ogMock.calls.length = 0;
  });

  it('answers 404 for an unknown card language without asking the API', async () => {
    const response = await GET(request(), context('evt-1', 'de'));
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).toBe('Not found');
    expect(serverApi.loadPublicEvent).not.toHaveBeenCalled();
    expect(ogMock.calls).toHaveLength(0);
  });

  it('answers 404 for a missing or hidden event', async () => {
    serverApi.loadPublicEvent.mockResolvedValueOnce({ status: 'not-found' });
    const response = await GET(request(), context('missing', 'en'));
    expect(response.status).toBe(404);
    expect(await response.text()).toBe('Not found');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(serverApi.loadPublicEvent).toHaveBeenCalledWith('missing');
    expect(ogMock.calls).toHaveLength(0);
  });

  it('answers 503 during an API outage so a false 404 is never cached', async () => {
    serverApi.loadPublicEvent.mockResolvedValueOnce({ status: 'unavailable' });
    const response = await GET(request(), context('evt-1', 'sv'));
    expect(response.status).toBe(503);
    expect(await response.text()).toBe('Preview card temporarily unavailable');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(ogMock.calls).toHaveLength(0);
  });

  it('returns a cacheable PNG with the event card and reuses the loaded fonts', async () => {
    const event = makeEvent({
      id: 'evt-1',
      title: 'Yalda Night',
      persianTitle: 'شب یلدا',
      startsAt: STARTS_AT,
      city: 'Stockholm',
    });
    serverApi.loadPublicEvent.mockResolvedValue({ status: 'ok', event });

    const response = await GET(request(), context('evt-1', 'en'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=3600, stale-while-revalidate=86400'
    );
    expect(ogMock.calls).toHaveLength(1);
    const first = ogMock.calls[0];
    expect(first.options.width).toBe(1200);
    expect(first.options.height).toBe(630);
    expect(first.options.fonts.map((font) => [font.name, font.weight, font.style])).toEqual([
      ['Vazirmatn', 400, 'normal'],
      ['Vazirmatn', 700, 'normal'],
    ]);
    for (const font of first.options.fonts) {
      expect(font.data).toBeInstanceOf(ArrayBuffer);
      expect(font.data.byteLength).toBeGreaterThan(1000);
    }

    const english = render(first.element);
    expect(screen.getByText('Yalda Night')).toBeInTheDocument();
    expect(
      screen.getByText(`${formatEventDate(STARTS_AT, 'en')} · Stockholm`)
    ).toBeInTheDocument();
    expect(screen.getAllByText('Tillsamanas')).toHaveLength(2);
    english.unmount();

    const persian = await GET(request(), context('evt-1', 'fa'));
    expect(persian.status).toBe(200);
    expect(ogMock.calls).toHaveLength(2);
    expect(ogMock.calls[1].options.fonts).toBe(first.options.fonts);
    const persianView = render(ogMock.calls[1].element);
    expect(screen.getByText('شب یلدا')).toBeInTheDocument();
    expect(screen.getByText('تیل‌ساماناس')).toBeInTheDocument();
    persianView.unmount();
  });
});
