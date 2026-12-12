import React from 'react';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { AppProvider } from '@/context/AppContext';
import { api } from '@/lib/api';
import {
  invokeReactHandler,
  renderWithApp,
  routerMock,
  setPathname,
} from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';
import type { NotificationItem } from '@/lib/types';

function notifications(): NotificationItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'n1',
      type: 'EVENT_CANCELLED',
      data: { title: 'Poetry' },
      readAt: null,
      createdAt: now,
    },
    {
      id: 'n2',
      type: 'INVITE_RECEIVED',
      data: { senderName: 'Nima' },
      readAt: now,
      createdAt: now,
    },
  ];
}

async function renderBell(
  pathname = '/en/events',
  items: NotificationItem[] = notifications(),
  onOpen?: () => void
) {
  stubMemberBoundary({ notifications: items });
  const view = await renderWithApp(<NotificationBell onOpen={onOpen} />, { pathname });
  const bell = await screen.findByRole('button', { name: 'Notifications' });
  return { view, bell };
}

describe('NotificationBell', () => {
  it('renders nothing for a guest', async () => {
    stubGuestBoundary();
    await renderWithApp(<NotificationBell />, { pathname: '/en/events' });

    await waitFor(() => expect(api.initAuth).toHaveBeenCalled());
    expect(
      screen.queryByRole('button', { name: 'Notifications' })
    ).not.toBeInTheDocument();
  });

  it('opens the inbox without reading rows and closes from the trigger', async () => {
    const onOpen = vi.fn();
    const { bell } = await renderBell('/en/events', notifications(), onOpen);

    expect(bell).toHaveAccessibleDescription('1 unread notification');
    fireEvent.click(bell);
    expect(onOpen).toHaveBeenCalledTimes(1);

    const panel = document.getElementById('notifications-panel') as HTMLElement;
    expect(panel).toHaveClass('fixed', 'inset-x-2', 'sm:w-[min(20rem,calc(100vw-1rem))]');
    expect(within(panel).getByText('“Poetry” was cancelled')).toBeInTheDocument();
    expect(within(panel).getByText('Nima invited you')).toBeInTheDocument();
    expect(api.markAllNotificationsRead).not.toHaveBeenCalled();
    expect(api.markNotificationRead).not.toHaveBeenCalled();

    fireEvent.click(within(panel).getByRole('button', { name: /mark all read/i }));
    await waitFor(() => expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(bell).not.toHaveAccessibleDescription());

    fireEvent.click(bell);
    expect(document.getElementById('notifications-panel')).toBeNull();
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape with focus return and on outside pointers', async () => {
    const { bell } = await renderBell('/en/events', []);

    fireEvent.click(bell);
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();
    expect(screen.getByText('No notifications yet.')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Enter' });
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();
    fireEvent.mouseDown(document.getElementById('notifications-panel') as HTMLElement);
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();
    fireEvent.mouseDown(bell);
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.getElementById('notifications-panel')).toBeNull();
    expect(bell).toHaveFocus();

    fireEvent.click(bell);
    fireEvent.mouseDown(document.body);
    expect(document.getElementById('notifications-panel')).toBeNull();

    fireEvent.click(bell);
    fireEvent.touchStart(document.body);
    expect(document.getElementById('notifications-panel')).toBeNull();

    fireEvent.click(bell);
    const event = new MouseEvent('mousedown', { bubbles: true });
    Object.defineProperty(event, 'target', { value: null });
    document.dispatchEvent(event);
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();
  });

  it('focuses the alert and restores the unread row when the read fails', async () => {
    const { bell } = await renderBell();
    routerMock.push.mockClear();
    vi.mocked(api.markNotificationRead).mockResolvedValueOnce(false);

    fireEvent.click(bell);
    fireEvent.click(screen.getByText('“Poetry” was cancelled'));

    const panel = document.getElementById('notifications-panel') as HTMLElement;
    const alert = await within(panel).findByRole('alert');
    expect(alert).toHaveTextContent(
      'Could not update the notification. Check your connection and try again.'
    );
    expect(alert).toHaveFocus();
    expect(within(panel).getAllByRole('alert')).toHaveLength(1);
    expect(routerMock.push).not.toHaveBeenCalled();
    expect(bell).toHaveAccessibleDescription('1 unread notification');
    expect(screen.getByText('“Poetry” was cancelled').closest('a')).toHaveAccessibleName(
      /Unread: “Poetry” was cancelled/
    );
  });

  it('keeps a late failure visible and focused when the inbox opens again', async () => {
    const { bell } = await renderBell();
    routerMock.push.mockClear();
    let resolveRead!: (value: boolean) => void;
    vi.mocked(api.markNotificationRead).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRead = resolve;
      })
    );

    fireEvent.click(bell);
    const row = screen.getByText('“Poetry” was cancelled').closest('a') as HTMLElement;
    fireEvent.click(row);
    fireEvent.click(row);
    expect(api.markNotificationRead).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(row).toHaveAttribute('aria-busy', 'true'));

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(document.getElementById('notifications-panel')).toBeNull());
    await act(async () => {
      resolveRead(false);
    });
    expect(routerMock.push).not.toHaveBeenCalled();
    expect(bell).toHaveAccessibleDescription('1 unread notification');

    fireEvent.click(bell);
    const panel = document.getElementById('notifications-panel') as HTMLElement;
    expect(await within(panel).findByRole('alert')).toHaveFocus();
  });

  it('routes a read row without another write and focuses the new heading', async () => {
    stubMemberBoundary({
      notifications: [
        {
          id: 'n2',
          type: 'INVITE_RECEIVED',
          data: { senderName: 'Nima' },
          readAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
      ],
    });
    routerMock.push.mockClear();
    const view = await renderWithApp(
      <>
        <main>
          <h1>Events</h1>
        </main>
        <NotificationBell />
      </>,
      { pathname: '/en/events' }
    );
    const bell = await screen.findByRole('button', { name: 'Notifications' });

    fireEvent.click(bell);
    fireEvent.click(screen.getByText('Nima invited you'));
    await waitFor(() => expect(routerMock.push).toHaveBeenCalledWith('/en/invites'));
    expect(api.markNotificationRead).not.toHaveBeenCalled();
    expect(document.getElementById('notifications-panel')).toBeNull();

    setPathname('/en/invites');
    view.rerender(
      <AppProvider>
        <main>
          <h1>Invites</h1>
        </main>
        <NotificationBell />
      </AppProvider>
    );
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Invites' })).toHaveFocus()
    );
  });

  it('keeps bulk read explicit, single-shot and recoverable', async () => {
    const { bell } = await renderBell();
    let resolveAll!: (value: boolean) => void;
    vi.mocked(api.markAllNotificationsRead).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAll = resolve;
      })
    );

    fireEvent.click(bell);
    const markAll = screen.getByRole('button', { name: 'Mark all read' });
    invokeReactHandler(markAll, 'onClick');
    invokeReactHandler(markAll, 'onClick');
    expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveAll(false);
    });
    const panel = document.getElementById('notifications-panel') as HTMLElement;
    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'Could not update the notification. Check your connection and try again.'
    );

    vi.mocked(api.markAllNotificationsRead).mockResolvedValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() =>
      expect(within(panel).queryByRole('alert')).not.toBeInTheDocument()
    );
    expect(bell).not.toHaveAccessibleDescription();
  });

  it('resolves the empty state in the page language', async () => {
    stubMemberBoundary({ notifications: [] });
    await renderWithApp(<NotificationBell />, { pathname: '/sv/events' });
    const bell = await screen.findByRole('button', { name: 'Aviseringar' });

    fireEvent.click(bell);
    expect(screen.getByText('Inga aviseringar än.')).toBeInTheDocument();
  });

  it('does not navigate when a successful read lands after the panel closes', async () => {
    const { bell } = await renderBell();
    routerMock.push.mockClear();
    let resolveRead!: (value: boolean) => void;
    vi.mocked(api.markNotificationRead).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRead = resolve;
      })
    );

    fireEvent.click(bell);
    fireEvent.click(screen.getByText('“Poetry” was cancelled'));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(document.getElementById('notifications-panel')).toBeNull());

    await act(async () => {
      resolveRead(true);
    });
    expect(routerMock.push).not.toHaveBeenCalled();
    expect(bell).not.toHaveAccessibleDescription();
  });
});
