import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as cityCardGET } from '@/app/og/cities/[slug]/[lang]/route';
import { GET as guideIndexCardGET } from '@/app/og/guides/[slug]/route';
import { GET as guideCardGET } from '@/app/og/guides/[slug]/[lang]/route';
import { CITY_HUBS } from '@/lib/cities';
import {
  CITY_HUB_COPY,
  cityHubCardContent,
  cityHubCardImage,
} from '@/lib/cityPages';
import {
  contentCardContent,
  contentCardImage,
  contentCardPath,
} from '@/lib/contentCard';
import { eventCardElement } from '@/lib/eventCardArt';
import { GUIDE_COPY, GUIDES_INDEX_COPY } from '@/lib/guideCopy';
import {
  guideCardContent,
  guideCardImage,
  guideIndexCardContent,
  guideIndexCardImage,
} from '@/lib/guidePages';
import { GUIDE_SLUGS } from '@/lib/guides';
import { LANGUAGES } from '@/lib/routes';

const ogMock = vi.hoisted(() => ({
  calls: [] as Array<{
    element: React.ReactElement;
    options: {
      width: number;
      height: number;
      fonts: Array<{ name: string; weight: number; style: string }>;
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

describe('content card model', () => {
  it('builds localized card paths with and without a slug', () => {
    expect(contentCardPath('guides', 'fa')).toBe('/og/guides/fa');
    expect(contentCardPath('guides', 'sv', 'fika-planning')).toBe(
      '/og/guides/fika-planning/sv'
    );
    expect(contentCardPath('guides', 'en', 'a b/c')).toBe('/og/guides/a%20b%2Fc/en');
    expect(contentCardPath('cities', 'en', 'malmo')).toBe('/og/cities/malmo/en');
  });

  it('builds card content and images with a section line, brand and alt text', () => {
    const content = contentCardContent('  Guides for Iranians  ', '  Guides  ', 'fa');
    expect(content).toMatchObject({
      title: 'Guides for Iranians',
      meta: 'Guides',
      brand: 'Tillsamanas',
      brandLabel: 'تیل‌ساماناس',
      brandSecondary: 'Tillsamanas',
      domain: 'tillsamanas.se',
      rtl: true,
    });
    expect(content.titleSize).toBe(62);
    expect(content.titleBreak).toBe('normal');

    expect(contentCardImage('/og/guides/fa', 'Guides for Iranians', 'Guides', 'fa')).toEqual({
      url: '/og/guides/fa',
      width: 1200,
      height: 630,
      type: 'image/png',
      alt: 'Guides for Iranians — Guides',
    });
    expect(contentCardImage('/og/guides/en', 'Guides', '   ', 'en').alt).toBe('Guides');

    const unbroken = contentCardContent('x'.repeat(200), 'Guide', 'en');
    expect(unbroken.title).toBe(`${'x'.repeat(83)}…`);
    expect(unbroken.titleSize).toBe(48);
    expect(unbroken.titleBreak).toBe('break-all');
  });

  it('gives the guides index and every guide a localized title card', () => {
    for (const lang of LANGUAGES) {
      const index = GUIDES_INDEX_COPY[lang];
      expect(guideIndexCardImage(lang)).toEqual({
        url: `/og/guides/${lang}`,
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: `${index.heading} — ${index.eyebrow}`,
      });
      expect(guideIndexCardContent(lang)).toEqual(
        contentCardContent(index.heading, index.eyebrow, lang)
      );

      for (const slug of GUIDE_SLUGS) {
        const copy = GUIDE_COPY[slug][lang];
        expect(guideCardImage(slug, lang)).toEqual({
          url: `/og/guides/${slug}/${lang}`,
          width: 1200,
          height: 630,
          type: 'image/png',
          alt: `${copy.heading} — ${copy.eyebrow}`,
        });
        expect(guideCardContent(slug, lang)).toEqual(
          contentCardContent(copy.heading, copy.eyebrow, lang)
        );
      }
    }
  });

  it('gives every city hub a localized title card', () => {
    for (const lang of LANGUAGES) {
      for (const hub of CITY_HUBS) {
        const copy = CITY_HUB_COPY[hub.slug][lang];
        expect(cityHubCardImage(hub, lang)).toEqual({
          url: `/og/cities/${hub.slug}/${lang}`,
          width: 1200,
          height: 630,
          type: 'image/png',
          alt: `${copy.heading} — ${copy.eyebrow}`,
        });
        expect(cityHubCardContent(hub, lang)).toEqual(
          contentCardContent(copy.heading, copy.eyebrow, lang)
        );
      }
    }
  });
});

describe('content card routes', () => {
  beforeEach(() => {
    ogMock.calls.length = 0;
  });

  const request = (path: string) => new Request(`https://tillsamanas.test${path}`);

  it('renders the guides index card for each language and rejects unknown languages', async () => {
    const missing = await guideIndexCardGET(request('/og/guides/de'), {
      params: Promise.resolve({ slug: 'de' }),
    });
    expect(missing.status).toBe(404);
    expect(await missing.text()).toBe('Not found');
    expect(missing.headers.get('cache-control')).toBe('no-store');
    expect(ogMock.calls).toHaveLength(0);

    for (const lang of LANGUAGES) {
      const response = await guideIndexCardGET(request(`/og/guides/${lang}`), {
        params: Promise.resolve({ slug: lang }),
      });
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/png');
      expect(response.headers.get('cache-control')).toBe(
        'public, max-age=3600, stale-while-revalidate=86400'
      );
    }
    expect(ogMock.calls).toHaveLength(LANGUAGES.length);
    expect(ogMock.calls[0].options).toMatchObject({ width: 1200, height: 630 });
    expect(ogMock.calls[0].options.fonts.map((font) => [font.name, font.weight])).toEqual([
      ['Vazirmatn', 400],
      ['Vazirmatn', 700],
    ]);

    const copy = GUIDES_INDEX_COPY.fa;
    const view = render(ogMock.calls[0].element);
    expect(screen.getByText(copy.heading)).toBeInTheDocument();
    expect(screen.getByText(copy.eyebrow)).toBeInTheDocument();
    expect(screen.getAllByText('Tillsamanas')).toHaveLength(2);
    view.unmount();
  });

  it('renders one guide article card and rejects unknown slugs or languages', async () => {
    for (const [slug, lang] of [
      ['bad-lang', 'de'],
      ['paris', 'en'],
      ['paris', 'de'],
    ] as const) {
      const response = await guideCardGET(request(`/og/guides/${slug}/${lang}`), {
        params: Promise.resolve({ slug, lang }),
      });
      expect(response.status).toBe(404);
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
    expect(ogMock.calls).toHaveLength(0);

    for (const slug of ['fika-planning', 'iranian-events-goteborg', 'iranian-events-malmo'] as const) {
      const response = await guideCardGET(request(`/og/guides/${slug}/sv`), {
        params: Promise.resolve({ slug, lang: 'sv' }),
      });
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/png');
    }
    expect(ogMock.calls).toHaveLength(3);
    const copy = GUIDE_COPY['iranian-events-goteborg'].sv;
    const view = render(eventCardElement(guideCardContent('iranian-events-goteborg', 'sv')));
    expect(screen.getByText(copy.heading)).toBeInTheDocument();
    expect(screen.getByText(copy.eyebrow)).toBeInTheDocument();
    view.unmount();
  });

  it('renders one city hub card and rejects unknown slugs or languages', async () => {
    for (const [slug, lang] of [
      ['stockholm', 'de'],
      ['paris', 'en'],
      ['paris', 'de'],
    ] as const) {
      const response = await cityCardGET(request(`/og/cities/${slug}/${lang}`), {
        params: Promise.resolve({ slug, lang }),
      });
      expect(response.status).toBe(404);
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
    expect(ogMock.calls).toHaveLength(0);

    for (const hub of CITY_HUBS) {
      const response = await cityCardGET(request(`/og/cities/${hub.slug}/en`), {
        params: Promise.resolve({ slug: hub.slug, lang: 'en' }),
      });
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/png');
    }
    expect(ogMock.calls).toHaveLength(CITY_HUBS.length);
    const copy = CITY_HUB_COPY.malmo.en;
    const view = render(ogMock.calls[2].element);
    expect(screen.getByText(copy.heading)).toBeInTheDocument();
    expect(screen.getByText(copy.eyebrow)).toBeInTheDocument();
    expect(screen.getAllByText('Tillsamanas')).toHaveLength(2);
    view.unmount();
  });
});
