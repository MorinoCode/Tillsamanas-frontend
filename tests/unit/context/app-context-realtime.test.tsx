import { act, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import { makeEvent } from '../support/harness';
import {
  app,
  hiddenHandler,
  navigateApp,
  notificationHandler,
  receiveHandler,
  renderApp,
  resetAppContextTest,
  restoredHandler,
  signIn,
  tokenHandler,
} from '../support/app-context';

describe('AppProvider realtime wiring', () => {
  beforeEach(resetAppContextTest);

  it('reads an incoming message on the open chat route and localizes a failed send', async () => {
    await renderApp('/chat');
    await signIn();
    await waitFor(() => expect(app.activeConvId).toBe('c1'));

    await act(async () => {
      receiveHandler?.({
        id: 'live-1',
        conversationId: 'c1',
        senderId: 'u2',
        text: 'Still there?',
      });
      receiveHandler?.({
        id: 'live-2',
        conversationId: 'c1',
        senderId: 'u2',
        text: 'One more',
      });
      await Promise.resolve();
    });
    expect(app.messagesMap.c1?.some((message) => message.id === 'live-1')).toBe(true);

    await act(async () => {
      hiddenHandler?.({ messageId: 'live-1' });
      await Promise.resolve();
    });
    expect(app.messagesMap.c1?.some((message) => message.id === 'live-1')).toBe(false);
    expect(app.messagesMap.c1?.some((message) => message.id === 'live-2')).toBe(true);

    vi.mocked(api.sendMessage).mockResolvedValueOnce(null);
    vi.mocked(api.getMessagePage).mockResolvedValueOnce({
      messages: [],
      hasMore: false,
      nextCursor: null,
    });
    await act(async () => {
      await app.handleSendMessage('c1', 'This will fail');
    });
    const visibleToast = screen.getByText('پیام ارسال نشد. اتصال را بررسی کنید.', {
      selector: 'span.text-berry',
    });
    expect(visibleToast).toBeVisible();
    expect(visibleToast.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('localizes a failed send in English', async () => {
    await renderApp('/en/chat');
    await signIn();
    await waitFor(() => expect(app.activeConvId).toBe('c1'));

    vi.mocked(api.sendMessage).mockResolvedValueOnce(null);
    vi.mocked(api.getMessagePage).mockResolvedValueOnce({
      messages: [],
      hasMore: false,
      nextCursor: null,
    });
    await act(async () => {
      await app.handleSendMessage('c1', 'This will fail');
    });
    expect(
      screen.getByText('Message not sent. Check your connection.', {
        selector: 'span.text-berry',
      })
    ).toBeVisible();
  });

  it('localizes a failed send in Swedish', async () => {
    await renderApp('/sv/chat');
    await signIn();
    await waitFor(() => expect(app.activeConvId).toBe('c1'));

    vi.mocked(api.sendMessage).mockResolvedValueOnce(null);
    vi.mocked(api.getMessagePage).mockResolvedValueOnce({
      messages: [],
      hasMore: false,
      nextCursor: null,
    });
    await act(async () => {
      await app.handleSendMessage('c1', 'Detta misslyckas');
    });
    expect(
      screen.getByText('Meddelandet skickades inte. Kontrollera anslutningen.', {
        selector: 'span.text-berry',
      })
    ).toBeVisible();
  });

  it('re-reads the selected thread when the chat route becomes current again', async () => {
    const view = await renderApp('/en/events');
    await signIn();
    await waitFor(() => expect(app.activeConvId).toBe('c1'));
    await waitFor(() => expect(api.getMessagePage).toHaveBeenCalledWith('c1'));
    const readsBefore = vi.mocked(api.getMessagePage).mock.calls.length;

    await act(async () => {
      receiveHandler?.({
        id: 'while-away',
        conversationId: 'c1',
        senderId: 'u2',
        text: 'Sent while you were away',
      });
      await Promise.resolve();
    });
    expect(app.conversations.find((row) => row.id === 'c1')?.unreadCount).toBeGreaterThan(0);

    await navigateApp(view, '/chat');
    await waitFor(() =>
      expect(vi.mocked(api.getMessagePage).mock.calls.length).toBeGreaterThan(readsBefore)
    );
    expect(app.activeConvId).toBe('c1');
    await waitFor(() =>
      expect(app.conversations.find((row) => row.id === 'c1')?.unreadCount).toBe(0)
    );
  });

  it('handles an event notification when no detail is open', async () => {
    await renderApp('/en/events');
    await signIn();
    await act(async () => {
      notificationHandler?.({ kind: 'event_notification', eventId: 'e1' });
      await Promise.resolve();
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('drops socket event detail and feed refreshes that finish after sign-out', async () => {
    const events = [makeEvent({ id: 'e1' })];
    vi.mocked(api.getEvents).mockResolvedValue(events);
    vi.mocked(api.getEventById).mockImplementation(async (id) =>
      events.find((event) => event.id === id) ?? null
    );
    await renderApp('/en/events');
    await signIn();
    await act(async () => {
      app.openEventDetail(events[0]!);
    });
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledTimes(1));

    // A detail refresh started for the member resolves after the tab became a guest.
    let resolveDetail!: (value: typeof events[number] | null) => void;
    vi.mocked(api.getEventById).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDetail = resolve;
      })
    );
    let resolveFeed!: (value: typeof events | null) => void;
    vi.mocked(api.getEvents).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFeed = resolve;
      })
    );
    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', eventId: 'e1' });
      await Promise.resolve();
    });
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledTimes(2));
    await act(async () => {
      app.handleSessionEnded();
    });
    await act(async () => {
      resolveDetail({ ...events[0]!, privateVenue: 'Previous host address' });
      resolveFeed([makeEvent({ id: 'leaked' })]);
      await Promise.resolve();
    });
    expect(app.selectedEvent).toBeNull();
    expect(app.events.some((event) => event.id === 'leaked')).toBe(false);
  });

  it('resets to guest when the server ended the socket and the probe finds no session', async () => {
    let disconnectHandler: ((reason: string) => void) | null = null;
    vi.spyOn(socketService, 'setServerDisconnectHandler').mockImplementation((handler) => {
      disconnectHandler = handler;
    });
    const revalidate = vi.spyOn(api, 'revalidateSession').mockResolvedValue(false);
    await renderApp('/en/events');
    await signIn();
    expect(disconnectHandler).toBeTypeOf('function');

    await act(async () => {
      disconnectHandler?.('io server disconnect');
      await Promise.resolve();
    });
    await waitFor(() => expect(revalidate).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(app.isAuthenticated).toBe(false));

    // A live session stays signed in after the probe.
    await signIn();
    revalidate.mockResolvedValueOnce(true);
    await act(async () => {
      disconnectHandler?.('io server disconnect');
      await Promise.resolve();
    });
    await waitFor(() => expect(revalidate).toHaveBeenCalledTimes(2));
    expect(app.isAuthenticated).toBe(true);

    // A probe that answers after a new session began must not reset it.
    let resolveProbe!: (alive: boolean) => void;
    revalidate.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveProbe = resolve;
      })
    );
    await act(async () => {
      disconnectHandler?.('io server disconnect');
      await Promise.resolve();
    });
    revalidate.mockResolvedValue(true);
    await act(async () => {
      await app.handleAuthSuccess({ ...app.currentUser, id: 'u3' }, 'new-session');
    });
    await act(async () => {
      resolveProbe(false);
      await Promise.resolve();
    });
    expect(app.isAuthenticated).toBe(true);
  });

  it('ignores a feed refresh that resolves after a newer one', async () => {
    const initial = [makeEvent({ id: 'e1' })];
    vi.mocked(api.getEvents).mockResolvedValue(initial);
    await renderApp();
    await signIn();

    const pending: Array<(value: typeof initial | null) => void> = [];
    vi.mocked(api.getEvents).mockImplementation(
      () => new Promise((resolve) => pending.push(resolve))
    );
    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', eventId: 'e1' });
      notificationHandler?.({ kind: 'event_changed', eventId: 'e2' });
      await Promise.resolve();
    });
    expect(pending).toHaveLength(2);

    const newest = [makeEvent({ id: 'e2' })];
    await act(async () => {
      pending[1](newest);
      await Promise.resolve();
    });
    expect(app.events.map((event) => event.id)).toEqual(['e2']);

    // The older request resolves last; it must not resurrect the old feed.
    await act(async () => {
      pending[0](initial);
      await Promise.resolve();
    });
    expect(app.events.map((event) => event.id)).toEqual(['e2']);
  });

  it('wires socket notifications, hidden messages and token refreshes', async () => {
    const events = [makeEvent({ id: 'e1' }), makeEvent({ id: 'e2' })];
    vi.mocked(api.getEvents).mockResolvedValue(events);
    vi.mocked(api.getEventById).mockImplementation(async (id) =>
      events.find((event) => event.id === id) ?? null
    );
    await renderApp();
    await signIn();
    app.openEventDetail(events[0]);
    await waitFor(() => expect(app.events).toHaveLength(2));

    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', eventId: 'e1' });
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', eventId: 'e2' });
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await act(async () => {
      notificationHandler?.({
        kind: 'event_changed',
        changeKind: 'EVENT_HIDDEN',
        eventId: 'e2',
      });
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    vi.mocked(api.getEvents).mockResolvedValueOnce(null);
    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', eventId: 'e2' });
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', eventId: 'e1' });
      await Promise.resolve();
    });
    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    await act(async () => {
      notificationHandler?.({ kind: 'event_notification', eventId: 'e1' });
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', eventId: 'e1' });
      notificationHandler?.({ kind: 'event_notification', eventId: 'e2' });
      await Promise.resolve();
    });
    await waitFor(() => expect(api.getEventById).toHaveBeenCalled());

    await act(async () => {
      notificationHandler?.({
        kind: 'event_changed',
        changeKind: 'EVENT_HIDDEN',
        eventId: 'e1',
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(app.events.some((event) => event.id === 'e1')).toBe(false));

    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', changeKind: 'EVENT_RESTORED', eventId: 'e1' });
      await Promise.resolve();
    });
    await act(async () => {
      notificationHandler?.({ kind: 'event_changed', eventId: 'e1' });
      await Promise.resolve();
    });
    vi.mocked(api.getNotifications).mockResolvedValueOnce(null as never);
    await act(async () => {
      notificationHandler?.({ kind: 'notification' });
      await Promise.resolve();
    });

    await act(async () => {
      notificationHandler?.({ kind: 'event_notification', eventId: 'e2' });
      notificationHandler?.({ kind: 'invite_received' });
      notificationHandler?.({ kind: 'invite_accepted' });
      notificationHandler?.({ kind: 'notification' });
      await Promise.resolve();
    });

    const notificationReads = vi.mocked(api.getNotifications).mock.calls.length;
    await act(async () => {
      notificationHandler?.({ kind: 'unexpected' });
      await Promise.resolve();
    });
    expect(api.getNotifications).toHaveBeenCalledTimes(notificationReads);

    await act(async () => {
      hiddenHandler?.({ messageId: 'm1' });
      hiddenHandler?.({});
      restoredHandler?.({ conversationId: 'c1' });
      restoredHandler?.({});
      await Promise.resolve();
    });

    expect(tokenHandler).toBeTypeOf('function');
    vi.mocked(socketService.connect).mockClear();
    await act(async () => {
      tokenHandler?.('fresh-token', 'refresh');
      // A sign-in is owned by handleAuthSuccess; this listener only reconnects
      // the socket for a silent refresh.
      tokenHandler?.('session-token', 'session');
      tokenHandler?.(null, 'signout');
    });
    expect(socketService.connect).toHaveBeenCalledWith('fresh-token', true);
    expect(socketService.connect).toHaveBeenCalledTimes(1);
    expect(socketService.disconnect).toHaveBeenCalled();
  });
});
