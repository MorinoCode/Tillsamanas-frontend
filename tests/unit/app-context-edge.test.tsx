import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useApp } from '@/context/AppContext';
import { api, AuthTransportError } from '@/lib/api';
import { makeEvent, member, renderWithApp } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';
import { app, Probe } from './support/app-context';
import type { User } from '@/lib/types';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('AppProvider failure branches', () => {
  it('drops a new-account nearby response that arrives after logout', async () => {
    stubGuestBoundary();
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));

    const nearby = deferred<{ users: User[]; locationUnknown: boolean }>();
    vi.mocked(api.getNearbyUsers).mockReturnValueOnce(nearby.promise);
    vi.mocked(api.getEvents).mockResolvedValueOnce([]);
    const fresh: User = { ...member, id: 'new-user', city: '', interests: [], bio: '' };

    let signIn: Promise<void> | undefined;
    await act(async () => {
      signIn = app.handleAuthSuccess(fresh, 'new-token', true);
    });
    await act(async () => {
      await app.handleLogout();
    });
    nearby.resolve({ users: [member], locationUnknown: false });
    await act(async () => {
      await signIn;
    });

    expect(app.isAuthenticated).toBe(false);
    expect(app.nearbyUsers.some((user) => user.id === member.id)).toBe(false);
  });

  it('falls back to a guest when initAuth rejects', async () => {
    stubGuestBoundary();
    vi.mocked(api.initAuth).mockRejectedValueOnce(new Error('auth offline'));
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');
  });

  it('keeps the server event snapshot when the live guest feed rejects', async () => {
    const seeded = makeEvent({ id: 'seeded' });
    stubGuestBoundary();
    vi.mocked(api.getEvents).mockRejectedValueOnce(new Error('feed offline'));
    await renderWithApp(<Probe />, { pathname: '/en/events', initialEvents: [seeded] });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    expect(app.events.map((event) => event.id)).toEqual(['seeded']);
  });

  it('clears boot loading when a sign-in wins the boot race', async () => {
    stubGuestBoundary();
    const auth = deferred<null>();
    vi.mocked(api.initAuth).mockReturnValueOnce(auth.promise);
    const view = await renderWithApp(<Probe />, { pathname: '/en/events' });

    await act(async () => {
      await app.handleAuthSuccess(member, 'token');
    });
    auth.resolve(null);
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    expect(app.isAuthenticated).toBe(true);
    view.unmount();
  });

  it('does not write boot state after the shell unmounts during a sign-in', async () => {
    stubGuestBoundary();
    const auth = deferred<null>();
    vi.mocked(api.initAuth).mockReturnValueOnce(auth.promise);
    const view = await renderWithApp(<Probe />, { pathname: '/en/events' });

    await act(async () => {
      await app.handleAuthSuccess(member, 'token');
    });
    view.unmount();
    auth.resolve(null);
    await Promise.resolve();
  });

  it('loads the event feed even when authenticated nearby rejects', async () => {
    const seeded = makeEvent({ id: 'seeded' });
    stubMemberBoundary({ events: [makeEvent({ id: 'e1' })], nearbyUsers: [member] });
    vi.mocked(api.getNearbyUsers).mockRejectedValueOnce(new Error('nearby offline'));
    await renderWithApp(<Probe />, { pathname: '/en/events', initialEvents: [seeded] });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    expect(app.isAuthenticated).toBe(true);
    // One failed endpoint no longer discards the other four.
    expect(app.events.map((event) => event.id)).toEqual(['e1']);
  });

  it('finishes loading and keeps the seed when the authenticated event feed rejects', async () => {
    const seeded = makeEvent({ id: 'seeded' });
    stubMemberBoundary({ nearbyUsers: [member] });
    vi.mocked(api.getEvents).mockRejectedValueOnce(new Error('feed offline'));
    await renderWithApp(<Probe />, { pathname: '/en/events', initialEvents: [seeded] });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    expect(app.isAuthenticated).toBe(true);
    expect(app.events.map((event) => event.id)).toEqual(['seeded']);
  });

  it('ignores an auth-transport rejection that lands after unmount', async () => {
    stubGuestBoundary();
    let reject!: (error: Error) => void;
    const auth = new Promise<null>((_resolve, fail) => {
      reject = fail;
    });
    vi.mocked(api.initAuth).mockReturnValueOnce(auth);
    const view = await renderWithApp(<Probe />, { pathname: '/en/events' });
    view.unmount();
    reject(new AuthTransportError('mismatch', 'late mismatch'));
    await Promise.resolve();
    expect(screen.queryByTestId('auth-transport-error')).not.toBeInTheDocument();
  });

  it.each([
    ['/en/events', 'Sign-in is blocked because the API and web deployment do not match.'],
    ['/sv/events', 'Inloggning är blockerad eftersom API- och webbkonfigurationen inte matchar.'],
    ['/', 'ورود و نشست به دلیل ناسازگاری پیکربندی API و وب غیرفعال است.'],
  ])('shows a persistent deployment banner at %s and retries', async (pathname, message) => {
    stubGuestBoundary();
    vi.mocked(api.initAuth).mockRejectedValueOnce(
      new AuthTransportError('mismatch', 'API says cookie, this build expects body.')
    );
    await renderWithApp(<Probe />, { pathname });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    const banner = screen.getByTestId('auth-transport-error');
    expect(banner).toHaveTextContent(message);
    expect(banner).toHaveTextContent('API says cookie, this build expects body.');

    const reload = vi.fn();
    const original = Object.getOwnPropertyDescriptor(window, 'location');
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { reload },
    });
    try {
      fireEvent.click(screen.getByRole('button', { name: /Retry|Försök igen|تلاش دوباره/ }));
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(window, 'location', original!);
    }
  });

  it('ignores an initAuth result that lands after unmount', async () => {
    stubGuestBoundary();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const auth = deferred<null>();
    vi.mocked(api.initAuth).mockReturnValueOnce(auth.promise);
    const view = await renderWithApp(<Probe />, { pathname: '/en/events' });
    view.unmount();
    auth.resolve(null);
    await Promise.resolve();
    expect(errors).not.toHaveBeenCalled();
  });

  it('ignores a guest feed result that lands after unmount', async () => {
    stubGuestBoundary();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const events = deferred<ReturnType<typeof makeEvent>[]>();
    vi.mocked(api.getEvents).mockReturnValueOnce(events.promise);
    const view = await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(api.getEvents).toHaveBeenCalled());
    view.unmount();
    events.resolve([]);
    await Promise.resolve();
    expect(errors).not.toHaveBeenCalled();
  });

  it('ignores an authenticated feed result that lands after unmount', async () => {
    stubMemberBoundary();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const events = deferred<ReturnType<typeof makeEvent>[]>();
    vi.mocked(api.getEvents).mockReturnValueOnce(events.promise);
    const view = await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(api.getEvents).toHaveBeenCalled());
    view.unmount();
    events.resolve([]);
    await Promise.resolve();
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('AppProvider modal and consumer wiring', () => {
  it('edits a host event from EventDetailModal and creates without a start', async () => {
    const hostEvent = makeEvent({ id: 'host-e', isHost: true, hostName: 'Host' });
    stubMemberBoundary({ events: [hostEvent] });
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));

    app.openEventDetail(hostEvent);
    expect(await screen.findByRole('dialog', { name: 'Poetry and fika' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(await screen.findByText('Edit event')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(await app.handleCreateEvent({ title: 'No start' })).toBe(false);
    expect(app.events.some((event) => event.title === 'No start')).toBe(false);
  });

  it.each([
    ['Invite to Event', /invite/i],
    ['Suggest Plan', /plan/i],
    ['Report profile', 'Report a violation'],
  ])('opens the %s action from UserProfileModal', async (action, dialogName) => {
    const other: User = { ...member, id: 'u2', name: 'Ali' };
    stubMemberBoundary({ nearbyUsers: [other] });
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));

    app.openUserProfile(other);
    expect(await screen.findByRole('dialog', { name: 'Ali' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: action }));
    expect(await screen.findByRole('dialog', { name: dialogName })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  });

  it('sends an event invite from the event list in UserProfileModal', async () => {
    const other: User = { ...member, id: 'u2', name: 'Ali' };
    stubMemberBoundary({ nearbyUsers: [other], events: [makeEvent({ id: 'ev-1', hostId: 'u1' })] });
    vi.spyOn(api, 'sendInvite').mockResolvedValue({ success: true });
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));

    app.openUserProfile(other);
    await screen.findByRole('dialog', { name: 'Ali' });
    fireEvent.click(screen.getByRole('button', { name: 'Invite to Event' }));
    expect(await screen.findByText('Poetry and fika')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    await waitFor(() => expect(api.sendInvite).toHaveBeenCalledWith({
      recipientId: 'u2',
      type: 'EVENT',
      eventId: 'ev-1',
    }));
    expect(screen.queryByRole('dialog', { name: /Invite/ })).not.toBeInTheDocument();
  });

  it('submits a suggested plan with the chosen type and note', async () => {
    const other: User = { ...member, id: 'u2', name: 'Ali' };
    stubMemberBoundary({ nearbyUsers: [other] });
    vi.spyOn(api, 'sendInvite').mockResolvedValue({ success: true });
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));

    app.openUserProfile(other);
    await screen.findByRole('dialog', { name: 'Ali' });
    fireEvent.click(screen.getByRole('button', { name: 'Suggest Plan' }));
    expect(await screen.findByRole('dialog', { name: 'Suggest a plan' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Drink / Mingle' }));
    // The page is English, so the options must be English too.
    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    fireEvent.change(screen.getByPlaceholderText(/café/), { target: { value: 'Cafe' } });
    fireEvent.change(screen.getByPlaceholderText(/grab a coffee/), { target: { value: 'See you' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send plan suggestion' }));
    await waitFor(() => expect(api.sendInvite).toHaveBeenCalledWith({
      recipientId: 'u2',
      type: 'PLAN',
      planType: 'Drink / Mingle',
      planWhen: 'Next week',
      planLocation: 'Cafe',
      planNote: 'See you',
    }));
  });

  it('hides every host and safety control from a guest, even on a stale host card', async () => {
    const guestEvent = makeEvent({
      id: 'guest-event',
      hostId: 'u2',
      isHost: true,
      privateVenue: 'Secret street 4',
      privateDetails: 'Door code 1234',
      attendees: [
        {
          id: 'a1',
          name: 'Guest',
          age: 30,
          avatarUrl: '',
          isVerified: false,
          deleted: false,
          status: 'PENDING',
        },
      ],
    });
    stubGuestBoundary({ events: [guestEvent] });
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    expect(app.isAuthenticated).toBe(false);

    app.openEventDetail(guestEvent);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Decline' })).not.toBeInTheDocument();
    expect(screen.queryByText('1 request waiting')).not.toBeInTheDocument();
    expect(screen.queryByText('Approved guests')).not.toBeInTheDocument();
    expect(screen.queryByText('Private details')).not.toBeInTheDocument();
    expect(screen.queryByText('Secret street 4')).not.toBeInTheDocument();
    expect(screen.queryByText('Door code 1234')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guest/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel event' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Report event' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Block host' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  });

  it('dismisses a toast through the visible stack', async () => {
    stubGuestBoundary();
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    app.addToast('Dismiss me');
    await waitFor(() => expect(screen.getAllByText('Dismiss me').length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByText('Dismiss me').at(-1) as HTMLElement);
    await waitFor(() => expect(screen.queryByText('Dismiss me')).not.toBeInTheDocument());
  });

  it('removes a toast when its timeout expires', async () => {
    stubGuestBoundary();
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    vi.useFakeTimers();
    try {
      act(() => app.addToast('Timed toast'));
      await act(async () => {
        vi.advanceTimersByTime(3600);
      });
      expect(screen.queryByText('Timed toast')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens the auth modal and clears a toast on its real timeout', async () => {
    stubGuestBoundary();
    await renderWithApp(<Probe />, { pathname: '/en/events' });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    act(() => app.openAuthModal('register'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    act(() => app.addToast('Real timer toast'));
    await waitFor(() => expect(screen.getAllByText('Real timer toast').length).toBeGreaterThan(0));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 3600));
    });
    expect(screen.queryByText('Real timer toast')).not.toBeInTheDocument();
  }, 8000);

  it('throws when useApp is rendered outside its provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Outside() {
      useApp();
      return null;
    }
    expect(() => render(<Outside />)).toThrow('useApp must be used within an AppProvider');
  });
});
