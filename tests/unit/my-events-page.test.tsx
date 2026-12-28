import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyEventsPageView } from '@/components/app/pages/MyEventsPageView';
import { api } from '@/lib/api';
import { stubAppBoundary } from './support/boundaries';
import { makeEvent, renderWithApp } from './support/harness';
import type { EventItem } from '@/lib/types';

const list = (data: EventItem[], nextCursor: string | null = null) => ({ data, nextCursor });

async function show(url = '/en/my-events') {
  window.history.replaceState(null, '', url);
  await renderWithApp(<MyEventsPageView />, { pathname: '/en/my-events' });
  await screen.findByRole('tablist');
}

describe('my events page', () => {
  beforeEach(() => {
    stubAppBoundary({ auth: 'member' });
    vi.spyOn(api, 'listMyEvents').mockResolvedValue(list([]));
    vi.spyOn(api, 'getEventById').mockResolvedValue(null);
  });

  it('opens the tab in the link and moves between tabs with the keyboard', async () => {
    await show('/en/my-events?tab=waiting');
    expect(api.listMyEvents).toHaveBeenCalledWith('waiting');
    expect(await screen.findByText('You have no requests waiting for an answer.')).toBeInTheDocument();

    const press = async (key: string, tab: string) => {
      await act(async () => {
        fireEvent.keyDown(screen.getByRole('tab', { selected: true }), { key });
      });
      expect(screen.getByRole('tab', { selected: true })).toHaveTextContent(tab);
    };
    await press('ArrowRight', 'Saved');
    await press('ArrowLeft', 'Waiting');
    await press('End', 'Past');
    await press('ArrowRight', 'Going');
    expect(window.location.search).toBe('');
    await press('ArrowLeft', 'Past');
    await press('Home', 'Going');
    await press('a', 'Going');
  });

  it('shows the host how many requests wait and opens the event from there', async () => {
    vi.mocked(api.listMyEvents).mockResolvedValue(
      list([makeEvent({ id: 'h1', isHost: true, isGoing: true, pendingRequests: 2 })])
    );
    vi.mocked(api.getEventById).mockResolvedValue(makeEvent({ id: 'h1', isHost: true, attendees: [] }));
    await show('/en/my-events?tab=hosting');
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: '2 requests are waiting for you' }));
    });
    expect(await screen.findByRole('dialog', {}, { timeout: 4000 })).toBeInTheDocument();
    // The list is read again once the dialog closes, whatever happened in it.
    const calls = vi.mocked(api.listMyEvents).mock.calls.length;
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(vi.mocked(api.listMyEvents).mock.calls.length).toBeGreaterThan(calls)
    );
  });

  it('opens the event behind a notification and forgets the link', async () => {
    vi.mocked(api.getEventById).mockResolvedValue(makeEvent({ id: 'e7', title: 'Linked fika' }));
    await show('/en/my-events?event=e7');
    expect(await screen.findByRole('dialog', { name: 'Linked fika' }, { timeout: 4000 })).toBeInTheDocument();
    expect(window.location.search).toBe('');
  });

  it('ignores a link with an unsafe event id', async () => {
    await show('/en/my-events?event=..%2Fadmin');
    await waitFor(() => expect(window.location.search).toBe(''));
    expect(api.getEventById).not.toHaveBeenCalled();
  });

  it('retries a failed list and never calls it empty', async () => {
    vi.mocked(api.listMyEvents).mockResolvedValueOnce(null);
    await show();
    expect(await screen.findByText('Your events could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByText('You have not joined an event yet.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('You have not joined an event yet.')).toBeInTheDocument();
  });

  it('adds the next page once and keeps the list when that page fails', async () => {
    vi.mocked(api.listMyEvents).mockResolvedValueOnce(
      list([makeEvent({ id: 'a', title: 'First' })], 'next')
    );
    await show();
    const more = await screen.findByRole('button', { name: 'Show more' });
    vi.mocked(api.listMyEvents).mockResolvedValueOnce(null);
    fireEvent.click(more);
    expect(await screen.findByText('Could not load more events.')).toBeInTheDocument();

    vi.mocked(api.listMyEvents).mockResolvedValueOnce(
      list([makeEvent({ id: 'a', title: 'First' }), makeEvent({ id: 'b', title: 'Second' })])
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(await screen.findByRole('heading', { name: 'Second' })).toBeInTheDocument();
    expect(api.listMyEvents).toHaveBeenLastCalledWith('going', 'next');
    expect(screen.getAllByRole('heading', { name: 'First' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('reads the list again after the member leaves an event', async () => {
    vi.spyOn(api, 'toggleRsvp').mockResolvedValue({ success: true, isGoing: false } as never);
    vi.mocked(api.listMyEvents).mockResolvedValueOnce(
      list([makeEvent({ id: 'far', title: 'Leaving', isGoing: true })])
    );
    await show();
    fireEvent.click(await screen.findByRole('button', { name: /Going.*Leaving/ }));
    expect(await screen.findByText('You have not joined an event yet.')).toBeInTheDocument();
    expect(api.toggleRsvp).toHaveBeenCalledWith('far');
  });

  it('starts a new event from a hosted one', async () => {
    vi.mocked(api.listMyEvents).mockResolvedValue(
      list([
        makeEvent({ id: 'h1', title: 'Old fika', isHost: true }),
        makeEvent({ id: 'g1', title: 'Guest night', isHost: false }),
      ])
    );
    await show('/en/my-events?tab=past');
    const copy = await screen.findAllByRole('button', { name: 'Create a new event from this one' });
    expect(copy).toHaveLength(1);
    fireEvent.click(copy[0]);
    expect(await screen.findByLabelText('Event title', {}, { timeout: 4000 })).toHaveValue('Old fika');
  });
});
