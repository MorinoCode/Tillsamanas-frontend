import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useApp, type AppContextType } from '@/context/AppContext';
import { api } from '@/lib/api';
import type { EventItem } from '@/lib/types';
import { makeEvent, member, renderWithApp } from './support/harness';
import { stubMemberBoundary } from './support/boundaries';

let app: AppContextType;
let refreshView: () => Promise<void>;

function RefreshProbe() {
  app = useApp();
  refreshView = app.refreshCurrentView;
  return null;
}

async function ready(pathname: string) {
  const view = await renderWithApp(<RefreshProbe />, { pathname });
  await waitFor(() => expect(app?.isAuthLoading).toBe(false));
  return view;
}

function DetailProbe({ event }: { event: EventItem }) {
  app = useApp();
  refreshView = app.refreshCurrentView;
  return (
    <button type="button" onClick={() => app.openEventDetail(event)}>
      open-detail
    </button>
  );
}

async function readyDetail(event: EventItem, pathname = '/en/events') {
  const view = await renderWithApp(<DetailProbe event={event} />, { pathname });
  await waitFor(() => expect(app?.isAuthLoading).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'open-detail' }));
  await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith(event.id));
  return view;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('refreshCurrentView', () => {
  const routes = [
    { path: '/en/nearby', method: 'getNearbyUsers' },
    { path: '/en/invites', method: 'getInvites' },
    { path: '/en/chat', method: 'getConversations' },
    { path: '/en/profile', method: 'getMe' },
    { path: '/en/events', method: 'getEvents' },
    { path: '/en', method: 'getEvents' },
    { path: '/guidelines', method: 'getEvents' },
  ] as const;

  it.each(routes)('refreshes $path through its own request', async ({ path, method }) => {
    stubMemberBoundary({ events: [makeEvent({ id: 'feed-event' })], nearbyUsers: [member] });
    vi.spyOn(api, 'getMe').mockResolvedValue(member);
    const view = await ready(path);

    const target = vi.mocked(api[method]);
    target.mockClear();
    await act(async () => {
      await refreshView();
    });
    expect(target).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('refreshes an open event detail and tolerates a missing one', async () => {
    const event = makeEvent({ id: 'detail-event' });
    stubMemberBoundary({ events: [event] });
    const view = await readyDetail(event);

    vi.mocked(api.getEventById).mockResolvedValueOnce({ ...event, title: 'Fresh detail' });
    await act(async () => {
      await refreshView();
    });
    expect(api.getEventById).toHaveBeenLastCalledWith(event.id);

    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    await act(async () => {
      await refreshView();
    });
    expect(app.events.map((item) => item.id)).toContain(event.id);
    view.unmount();
  });

  it('does not load the feed on a non-feed page with an open detail', async () => {
    const event = makeEvent({ id: 'page-event' });
    stubMemberBoundary({ events: [event] });
    const view = await readyDetail(event, '/guidelines');
    vi.mocked(api.getEvents).mockClear();

    await act(async () => {
      await refreshView();
    });
    expect(api.getEventById).toHaveBeenCalledWith(event.id);
    expect(api.getEvents).not.toHaveBeenCalled();
    view.unmount();
  });

  it('ignores a detail answer that lands after another open', async () => {
    const event = makeEvent({ id: 'race-event' });
    stubMemberBoundary({ events: [event] });
    const view = await readyDetail(event);

    const pending = deferred<EventItem | null>();
    vi.mocked(api.getEventById).mockReturnValueOnce(pending.promise);
    const refreshing = refreshView();
    vi.mocked(api.getEventById).mockResolvedValueOnce({ ...event, title: 'Newer detail' });
    fireEvent.click(screen.getByRole('button', { name: 'open-detail' }));
    pending.resolve({ ...event, title: 'Older detail' });
    await act(async () => {
      await refreshing;
    });
    view.unmount();
  });

  it('ignores a feed answer that lands after the session changed', async () => {
    stubMemberBoundary({ events: [makeEvent({ id: 'feed' })] });
    const view = await ready('/en/events');

    const pending = deferred<EventItem[] | null>();
    vi.mocked(api.getEvents).mockReturnValueOnce(pending.promise as Promise<EventItem[]>);
    const refreshing = refreshView();
    await act(async () => {
      await app.handleLogout();
    });
    pending.resolve([makeEvent({ id: 'late-feed' })]);
    await act(async () => {
      await refreshing;
    });
    vi.mocked(api.getEvents).mockResolvedValueOnce(null);
    await act(async () => {
      await refreshView();
    });
    view.unmount();
  });
});
