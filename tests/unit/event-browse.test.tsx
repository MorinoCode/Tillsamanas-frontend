import React from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EventsPageView } from '@/components/app/pages/EventsPageView';
import { CITY_HUBS, cityHubPath } from '@/lib/cities';
import { CITY_HUB_COPY } from '@/lib/cityPages';
import {
  EVENT_BROWSE_LABELS,
  EVENT_CITY_LABELS,
  EVENT_GUIDE_LABELS,
  eventRelatedGuideSlugs,
} from '@/lib/eventBrowse';
import { GUIDE_SLUGS, guidePath } from '@/lib/guides';
import { makeEvent, renderWithApp } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

const LANGS = ['fa', 'sv', 'en'] as const;
const prefixFor = (lang: (typeof LANGS)[number]) => (lang === 'fa' ? '' : `/${lang}`);

describe('event browse link labels', () => {
  it('uses non-empty labels and keeps city and guide labels aligned with their pages', () => {
    for (const lang of LANGS) {
      for (const value of Object.values(EVENT_BROWSE_LABELS[lang])) {
        expect(value.length).toBeGreaterThan(2);
      }
      for (const hub of CITY_HUBS) {
        expect(EVENT_CITY_LABELS[lang][hub.slug]).toBe(CITY_HUB_COPY[hub.slug][lang].cityLabel);
      }
      expect(Object.keys(EVENT_GUIDE_LABELS[lang]).sort()).toEqual([...GUIDE_SLUGS].sort());
      for (const slug of GUIDE_SLUGS) {
        expect(EVENT_GUIDE_LABELS[lang][slug].length).toBeGreaterThan(2);
      }
    }
  });

  it('selects related guides from the event city and category', () => {
    expect(eventRelatedGuideSlugs(makeEvent({ city: 'Stockholm', category: 'CULTURE' }))).toEqual([
      'iranian-events-stockholm',
      'iranian-concerts-culture-nights-sweden',
      'host-a-safe-meetup',
    ]);
    expect(eventRelatedGuideSlugs(makeEvent({ city: 'Stockholm', category: 'NIGHTLIFE' }))).toEqual([
      'iranian-events-stockholm',
      'iranian-concerts-culture-nights-sweden',
      'host-a-safe-meetup',
    ]);
    expect(eventRelatedGuideSlugs(makeEvent({ city: 'Stockholm', category: 'FIKA' }))).toEqual([
      'iranian-events-stockholm',
      'fika-planning',
      'host-a-safe-meetup',
    ]);
    expect(eventRelatedGuideSlugs(makeEvent({ city: 'Uppsala', category: 'SPORTS' }))).toEqual([
      'iranian-events-uppsala',
      'host-a-safe-meetup',
    ]);
    expect(eventRelatedGuideSlugs(makeEvent({ city: 'Uppsala', category: 'FIKA' }))).toEqual([
      'iranian-events-uppsala',
      'fika-planning',
      'host-a-safe-meetup',
    ]);
    expect(eventRelatedGuideSlugs(makeEvent({ city: 'Göteborg', category: 'PARTY' }))).toEqual([
      'iranian-events-goteborg',
      'host-a-safe-meetup',
    ]);
    expect(eventRelatedGuideSlugs(makeEvent({ city: 'Malmö', category: 'FIKA' }))).toEqual([
      'iranian-events-malmo',
      'fika-planning',
      'host-a-safe-meetup',
    ]);
    expect(eventRelatedGuideSlugs(makeEvent({ city: '', category: 'FIKA' }))).toEqual([
      'fika-planning',
      'host-a-safe-meetup',
    ]);
  });
});

describe('events list city browse strip', () => {
  it.each(LANGS)('renders the %s browse strip on the public events page', async (lang) => {
    stubGuestBoundary({ events: [] });
    const prefix = prefixFor(lang);
    const view = await renderWithApp(<EventsPageView />, {
      pathname: `${prefix}/events`,
    });
    const copy = EVENT_BROWSE_LABELS[lang];

    const feedLink = screen.getByRole('link', {
      name: { fa: 'فید Atom ایونت‌ها', sv: 'Atom-flöde för evenemang', en: 'Events Atom feed' }[
        lang
      ],
    });
    expect(feedLink).toHaveAttribute(
      'href',
      { fa: '/feed.xml', sv: '/sv/feed.xml', en: '/en/feed.xml' }[lang]
    );
    expect(feedLink).toHaveAttribute('type', 'application/atom+xml');

    const cities = screen.getByRole('navigation', { name: copy.citiesAria });
    expect(within(cities).getByText(copy.citiesLead)).toBeInTheDocument();
    for (const hub of CITY_HUBS) {
      expect(
        within(cities).getByRole('link', { name: EVENT_CITY_LABELS[lang][hub.slug] })
      ).toHaveAttribute('href', `${prefix}${cityHubPath(hub.slug)}`);
    }
    const guides = screen.getByRole('navigation', { name: copy.guidesAria });
    expect(within(guides).getByText(copy.guidesLead)).toBeInTheDocument();
    for (const slug of GUIDE_SLUGS) {
      expect(
        within(guides).getByRole('link', { name: EVENT_GUIDE_LABELS[lang][slug] })
      ).toHaveAttribute('href', `${prefix}${guidePath(slug)}`);
    }
    expect(within(guides).getByRole('link', { name: copy.allGuides })).toHaveAttribute(
      'href',
      `${prefix}/guides`
    );
    view.unmount();
  });
});
