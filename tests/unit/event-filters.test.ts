import { describe, expect, it } from 'vitest';
import {
  eventsFilterHref,
  eventsFilterPath,
  parseEventFilters,
  replaceEventFilterParams,
} from '@/lib/eventFilters';

describe('parseEventFilters', () => {
  it('reads supported city and category params from a query string or URLSearchParams', () => {
    expect(parseEventFilters('?city=Stockholm&category=FIKA')).toEqual({
      city: 'Stockholm',
      category: 'FIKA',
    });
    expect(parseEventFilters(new URLSearchParams('city=G%C3%B6teborg&category=CULTURE'))).toEqual({
      city: 'Göteborg',
      category: 'CULTURE',
    });
  });

  it('ignores unknown or malformed filters and accepts each supported value alone', () => {
    expect(parseEventFilters('?city=Paris&category=NOPE')).toEqual({});
    expect(parseEventFilters('')).toEqual({});
    expect(parseEventFilters('?city=Malm%C3%B6')).toEqual({ city: 'Malmö' });
    expect(parseEventFilters('?category=ALL')).toEqual({});
    expect(parseEventFilters('?category=GAMES')).toEqual({ category: 'GAMES' });
  });
});

describe('eventsFilterHref', () => {
  it('builds localized links with a stable parameter order', () => {
    expect(eventsFilterHref('fa')).toBe('/events');
    expect(eventsFilterHref('fa', { city: 'Stockholm' })).toBe('/events?city=Stockholm');
    expect(eventsFilterHref('sv', { category: 'FIKA' })).toBe('/sv/events?category=FIKA');
    expect(eventsFilterHref('en', { city: 'Göteborg', category: 'CULTURE' })).toBe(
      '/en/events?city=G%C3%B6teborg&category=CULTURE'
    );
  });
});

describe('replaceEventFilterParams', () => {
  it('updates city and category while keeping the path, hash and other params', () => {
    expect(
      replaceEventFilterParams(
        'https://tillsamanas.test/en/events?event=evt-1#top',
        'Stockholm',
        'FIKA'
      )
    ).toBe('/en/events?event=evt-1&city=Stockholm&category=FIKA#top');
  });

  it('removes filters for all, empty or unsupported values', () => {
    expect(
      replaceEventFilterParams(
        'https://tillsamanas.test/events?city=Stockholm&category=FIKA',
        'all',
        'ALL'
      )
    ).toBe('/events');
    expect(
      replaceEventFilterParams(
        'https://tillsamanas.test/sv/events?city=Stockholm&category=FIKA',
        'Paris',
        'NOPE'
      )
    ).toBe('/sv/events');
    expect(replaceEventFilterParams('https://tillsamanas.test/events', '', '')).toBe('/events');
  });

  it('reads and writes the day window and the free filter', () => {
    expect(parseEventFilters('?when=weekend&free=1')).toEqual({ when: 'weekend', free: true });
    expect(parseEventFilters('?when=tomorrow&free=yes')).toEqual({});
    expect(eventsFilterPath({ when: 'today', free: true })).toBe('/events?when=today&free=1');
    const href = 'https://tillsamanas.test/events?event=e1';
    const filtered = replaceEventFilterParams(href, 'all', 'ALL', { when: 'today', free: true });
    expect(filtered).toBe('/events?event=e1&when=today&free=1');
    expect(replaceEventFilterParams(`https://tillsamanas.test${filtered}`, 'all', 'ALL')).toBe(
      '/events?event=e1'
    );
  });
});
