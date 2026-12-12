import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { makeEvent, member, renderWithApp } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

/**
 * A guest can tap an event card while the stored session is still hydrating.
 * The private detail must arrive after authentication resolves, not only on
 * the next open.
 */
describe('late session hydration', () => {
  it('refetches an event opened before the member session resolves', async () => {
    const event = makeEvent({ id: 'late-auth-event', title: 'Late auth event' });
    stubGuestBoundary({ events: [event] });
    let resolveAuth!: (value: Awaited<ReturnType<typeof api.initAuth>>) => void;
    vi.mocked(api.initAuth).mockReturnValue(
      new Promise((resolve) => {
        resolveAuth = resolve;
      })
    );
    vi.mocked(api.getEventById).mockResolvedValue({
      ...event,
      privateVenue: 'Late-auth private venue',
    });

    function Probe() {
      const { openEventDetail } = useApp();
      return (
        <button type="button" onClick={() => openEventDetail(event)}>
          open event
        </button>
      );
    }

    await renderWithApp(<Probe />);
    fireEvent.click(screen.getByRole('button', { name: 'open event' }));
    await waitFor(() => expect(api.getEventById).not.toHaveBeenCalled());

    await act(async () => {
      resolveAuth({ token: 'late-token', user: member });
    });

    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith(event.id));
  });

  it('tells the member when the late detail cannot be loaded', async () => {
    const event = makeEvent({ id: 'late-auth-missing', title: 'Late auth missing' });
    stubGuestBoundary({ events: [event] });
    let resolveAuth!: (value: Awaited<ReturnType<typeof api.initAuth>>) => void;
    vi.mocked(api.initAuth).mockReturnValue(
      new Promise((resolve) => {
        resolveAuth = resolve;
      })
    );
    vi.mocked(api.getEventById).mockResolvedValue(null);

    function Probe() {
      const { openEventDetail } = useApp();
      return (
        <button type="button" onClick={() => openEventDetail(event)}>
          open missing event
        </button>
      );
    }

    await renderWithApp(<Probe />, { pathname: '/en/events' });
    fireEvent.click(screen.getByRole('button', { name: 'open missing event' }));
    await act(async () => {
      resolveAuth({ token: 'late-token', user: member });
    });

    expect(
      (await screen.findAllByText('Could not open the event. Please try again.')).length
    ).toBeGreaterThan(0);
  });
});
