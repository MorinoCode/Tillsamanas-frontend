import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { EventsTab } from '@/components/app/EventsTab';
import { api } from '@/lib/api';
import { makeEvent, renderWithApp } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

describe('EventsTab filter query cache and 24-row pagination', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/en/events');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('serves repeated filter selections immediately from the 30s client cache and reloads after expiry', async () => {
    const stockholm = makeEvent({ id: 'e-sth', title: 'Stockholm Coffee', city: 'Stockholm' });
    const malmo = makeEvent({ id: 'e-mlm', title: 'Malmö Dinner', city: 'Malmö' });
    stubGuestBoundary({ events: [stockholm] });
    const page = vi.mocked(api.getEventsPage);
    page
      .mockResolvedValueOnce({ data: [stockholm], nextCursor: 'c-sth' })
      .mockResolvedValueOnce({ data: [malmo], nextCursor: null });

    await renderWithApp(
      <EventsTab
        events={[stockholm]}
        onToggleRsvp={vi.fn()}
        onOpenDetails={vi.fn()}
        lang="en"
      />,
      { pathname: '/en/events', initialEvents: [stockholm] }
    );

    // Wait for initial default upcoming page to populate the cache.
    await waitFor(
      () => expect(page).toHaveBeenCalledWith(expect.objectContaining({ limit: 24, scope: 'upcoming' })),
      { timeout: 1500 }
    );
    await screen.findByRole('button', { name: 'Load more' });

    // Switch city -> misses cache, fetches Malmö.
    fireEvent.change(screen.getByLabelText('Filter by city'), { target: { value: 'Malmö' } });
    expect(await screen.findByText('Malmö Dinner', undefined, { timeout: 1500 })).toBeInTheDocument();
    expect(page).toHaveBeenCalledTimes(2);

    // Switch back to All -> instant cache hit with zero additional API call.
    fireEvent.change(screen.getByLabelText('Filter by city'), { target: { value: 'all' } });
    expect(await screen.findByText('Stockholm Coffee')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load more' })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(page).toHaveBeenCalledTimes(2);

    // After the 30s TTL passes, returning to Malmö refetches fresh data.
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'e-mlm-2', title: 'Malmö Refreshed', city: 'Malmö' })],
      nextCursor: null,
    });
    fireEvent.change(screen.getByLabelText('Filter by city'), { target: { value: 'Malmö' } });
    expect(await screen.findByText('Malmö Refreshed', undefined, { timeout: 1500 })).toBeInTheDocument();
    expect(page).toHaveBeenCalledTimes(3);
    nowSpy.mockRestore();
  });

  it('evicts the client filter cache cleanly once it reaches the 40-entry cap', async () => {
    const seed = makeEvent({ id: 'e-seed', title: 'Seed Event' });
    stubGuestBoundary({ events: [seed] });
    const page = vi.mocked(api.getEventsPage);
    page.mockImplementation(async (params) => ({
      data: [makeEvent({ id: `ev-${params?.q ?? 'init'}`, title: `Title ${params?.q ?? 'init'}` })],
      nextCursor: null,
    }));

    vi.useFakeTimers();
    try {
      await renderWithApp(
        <EventsTab
          events={[seed]}
          onToggleRsvp={vi.fn()}
          onOpenDetails={vi.fn()}
          lang="en"
        />,
        { pathname: '/en/events', initialEvents: [seed] }
      );
      await vi.advanceTimersByTimeAsync(350);

      const input = screen.getByPlaceholderText(/search/i);
      for (let i = 0; i < 40; i += 1) {
        fireEvent.change(input, { target: { value: `q-${i}` } });
        await vi.advanceTimersByTimeAsync(350);
      }

      const callsBefore = page.mock.calls.length;
      // q-0 was cleared when the 41st distinct filter query hit the cap.
      fireEvent.change(input, { target: { value: 'q-0' } });
      await vi.advanceTimersByTimeAsync(350);
      expect(page.mock.calls.length).toBe(callsBefore + 1);
    } finally {
      vi.useRealTimers();
    }
  });
});
