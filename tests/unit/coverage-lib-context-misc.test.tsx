import React from 'react';
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { eventsItemList } from '@/lib/structuredData';
import { getMissingProfileFields } from '@/lib/profileCompleteness';
import { cardHeight, copiesNeeded, layoutSlots } from '@/lib/curvedCarousel';
import { nextWeeklyDate } from '@/lib/time';
import MyEventsPage, { metadata as myEventsMetadata } from '@/app/(fa)/my-events/page';
import { api } from '@/lib/api';
import { makeEvent, renderWithApp } from './support/harness';
import { stubMemberBoundary } from './support/boundaries';

describe('Utility libs and Persian my-events page coverage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('marks sold-out and in-stock events with finite spotsLeft in structuredData', () => {
    const now = Date.UTC(2026, 5, 1, 10, 0, 0);
    const future = '2026-06-10T18:00:00.000Z';
    const soldOutEvent = makeEvent({
      id: 'sold-out',
      startsAt: future,
      priceSEK: 100,
      spotsLeft: 10,
      attendeeCount: 10,
    });
    const inStockEvent = makeEvent({
      id: 'in-stock',
      startsAt: future,
      priceSEK: 0,
      spotsLeft: 10,
      attendeeCount: 4,
    });

    const list = eventsItemList([soldOutEvent, inStockEvent], 'en', now) as {
      itemListElement: Array<{ item: { offers: { availability: string } } }>;
    };
    expect(list.itemListElement[0].item.offers.availability).toBe('https://schema.org/SoldOut');
    expect(list.itemListElement[1].item.offers.availability).toBe('https://schema.org/InStock');
  });

  it('handles null/undefined user and non-array interests in getMissingProfileFields', () => {
    expect(getMissingProfileFields(null)).toEqual(['name', 'age', 'city', 'interests']);
    expect(getMissingProfileFields(undefined)).toEqual(['name', 'age', 'city', 'interests']);
    expect(
      getMissingProfileFields({
        name: 'Sara',
        age: 29,
        city: 'Stockholm',
        interests: null as unknown as string[],
      })
    ).toEqual(['interests']);
  });

  it('uses compact cardHeight on narrow mobile viewports in curvedCarousel', () => {
    expect(cardHeight(375)).toBe(440);
    expect(cardHeight(640)).toBe(544);
    expect(copiesNeeded(5, 1280)).toBeGreaterThanOrEqual(1);
    const slots = layoutSlots(0, 5, 375);
    expect(slots).toHaveLength(5);
  });

  it('falls back to now in nextWeeklyDate when startsAt is not a valid date', () => {
    const now = Date.UTC(2026, 5, 1, 12, 0, 0);
    const next = nextWeeklyDate('invalid-iso-string', now);
    expect(next).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('exports Persian my-events metadata and renders the Persian my-events page', async () => {
    expect(myEventsMetadata.title).toBeTruthy();
    stubMemberBoundary();
    vi.spyOn(api, 'listMyEvents').mockResolvedValue({ data: [], nextCursor: null });
    await renderWithApp(<MyEventsPage />, { pathname: '/my-events' });
    expect(await screen.findByRole('tablist')).toBeInTheDocument();
  });
});
