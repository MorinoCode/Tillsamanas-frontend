import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { AVATAR_PRESETS } from '@/lib/avatars';
import { DICTIONARY } from '@/lib/i18n';
import type { User } from '@/lib/types';
import { makeEvent, member, renderWithApp } from '../support/harness';
import { ProfilePageView } from '@/components/app/pages/ProfilePageView';
import {
  Probe,
  app,
  closeDialog,
  notificationHandler,
  other,
  renderApp,
  resetAppContextTest,
  signIn,
} from '../support/app-context';
import { getInMemoryRefreshToken, stubMemberBoundary } from '../support/boundaries';

describe('AppProvider onboarding and session end', () => {
  beforeEach(resetAppContextTest);

  it('handles new-account onboarding, profile saves and logout', async () => {
    await renderApp();
    await signIn();

    const fresh: User = { ...member, id: 'new-user', city: '', interests: [], bio: '' };
    await act(async () => {
      await app.handleAuthSuccess(fresh, 'new-token', true);
    });
    expect(app.isOnboarding).toBe(true);
    expect(app.events.length).toBeGreaterThan(0);

    const profile = vi.mocked(api.updateProfile);
    profile.mockResolvedValueOnce({ success: false });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Stockholm' } });
    fireEvent.click(screen.getByRole('button', { name: 'Coffee / Fika' }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hello' } });
    fireEvent.click(screen.getByRole('button', { name: /done/i }));
    await waitFor(() => expect(profile).toHaveBeenCalled());
    expect(app.isOnboarding).toBe(true);

    const nearbyCalls = vi.mocked(api.getNearbyUsers).mock.calls.length;
    profile.mockResolvedValueOnce({ success: true });
    fireEvent.click(screen.getByRole('button', { name: /done/i }));
    await waitFor(() => expect(app.isOnboarding).toBe(false));
    expect(app.currentUser.city).toBe('Stockholm');
    await act(async () => {
      await app.ensureNearbyLoaded();
    });
    await waitFor(() =>
      expect(vi.mocked(api.getNearbyUsers).mock.calls.length).toBeGreaterThan(nearbyCalls)
    );
    expect(profile).toHaveBeenLastCalledWith({
      name: member.name,
      age: member.age,
      city: 'Stockholm',
      interests: ['Coffee / Fika'],
      bio: 'Hello',
      onboardingCompleted: true,
      weeklyDigest: false,
    });

    app.openCreateEvent();
    await closeDialog();
    app.openEditEvent(makeEvent());
    await closeDialog();
    app.openReport({ targetType: 'EVENT', targetId: 'e1' });
    await closeDialog();
    app.openUserProfile(other);
    await closeDialog();
    app.openInviteToEvent(other);
    await closeDialog();
    app.openSuggestPlan(other);
    await closeDialog();
    app.openEditProfile();
    await closeDialog();

    await act(async () => {
      await app.handleLogout();
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');
    expect(app.events.every((event) => !event.isGoing)).toBe(true);
    expect(api.logout).toHaveBeenCalled();
  });

  it('reopens onboarding when a profile edit clears a required field', async () => {
    await renderApp();
    await signIn();
    expect(app.isOnboarding).toBe(false);
    vi.mocked(api.updateProfile).mockResolvedValueOnce({
      success: true,
      user: { ...member, interests: [] },
    });
    await act(async () => {
      await app.handleUpdateProfile({ interests: [] });
    });
    expect(app.isOnboarding).toBe(true);
  });

  it('drops host-only event data from the page and the open dialog on logout', async () => {
    await renderApp();
    const hosted = makeEvent({
      id: 'host-private',
      title: 'Private host event',
      isHost: true,
      hostId: member.id,
      privateVenue: 'Secret street 4',
      privateDetails: 'Door code 1234',
      attendees: [
        {
          id: 'a1',
          name: 'Approved guest',
          age: 30,
          avatarUrl: '',
          isVerified: true,
          deleted: false,
          status: 'APPROVED',
        },
      ],
    });
    vi.mocked(api.getEvents).mockResolvedValueOnce([hosted]);
    await signIn();
    expect(app.events).toContainEqual(hosted);

    app.openEventDetail(hosted);
    expect(await screen.findByText('Private details')).toBeInTheDocument();
    expect(screen.getByText('Secret street 4')).toBeInTheDocument();

    // Hold the guest feed open so the assertion sees the state produced by
    // logout itself, not a later refresh that hides a missing clear.
    let releasePublic!: (events: ReturnType<typeof makeEvent>[]) => void;
    const publicFeed = [makeEvent({ id: 'public-feed', title: 'Public fika' })];
    vi.mocked(api.getEvents).mockReturnValueOnce(
      new Promise((resolve) => {
        releasePublic = resolve;
      })
    );

    await act(async () => {
      await app.handleLogout();
    });

    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Secret street 4')).not.toBeInTheDocument();
    expect(screen.queryByText('Door code 1234')).not.toBeInTheDocument();
    expect(app.events).toHaveLength(0);
    expect(app.events).not.toContainEqual(hosted);

    await act(async () => {
      releasePublic(publicFeed);
    });
    await waitFor(() => expect(app.events.some((event) => event.id === 'public-feed')).toBe(true));
    expect(
      app.events.every(
        (event) => !event.isHost && !event.privateVenue && !event.privateDetails && !event.attendees
      )
    ).toBe(true);

    // A stale host card held by the old session must still be inert for a guest.
    app.openEventDetail(hosted);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('Private details')).not.toBeInTheDocument();
    expect(screen.queryByText('Secret street 4')).not.toBeInTheDocument();
    expect(screen.queryByText('Door code 1234')).not.toBeInTheDocument();
    expect(screen.queryByText('Approved guests')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel event' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  });

  it('adopts the account a sibling tab switched to in the shared cookie', async () => {
    let switchSession: (() => void) | null = null;
    vi.spyOn(api, 'onSessionSwitch').mockImplementation((listener) => {
      switchSession = listener;
    });
    await renderApp();
    await waitFor(() => expect(switchSession).not.toBeNull());

    vi.mocked(api.initAuth).mockRejectedValueOnce(new Error('offline'));
    await act(async () => {
      switchSession?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');

    vi.mocked(api.initAuth).mockResolvedValueOnce({ token: 'switched-token', user: member });
    await act(async () => {
      switchSession?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await waitFor(() => expect(app.isAuthenticated).toBe(true));
    expect(app.currentUser.id).toBe(member.id);
  });

  it('ignores a silent session switch that resolves after the session ended', async () => {
    let switchSession: (() => void) | null = null;
    let endSession: (() => void) | null = null;
    vi.spyOn(api, 'onSessionSwitch').mockImplementation((listener) => {
      switchSession = listener;
    });
    vi.spyOn(api, 'onSessionEnded').mockImplementation((listener) => {
      endSession = listener;
    });
    await renderApp();
    await waitFor(() => expect(switchSession && endSession).toBeTruthy());

    let resolveAuth!: (value: Awaited<ReturnType<typeof api.initAuth>>) => void;
    vi.mocked(api.initAuth).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAuth = resolve;
      })
    );
    act(() => {
      switchSession?.();
    });
    await act(async () => {
      endSession?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await act(async () => {
      resolveAuth({ token: 'stale-token', user: member });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');
  });

  it('resets host data when another tab ends the shared session', async () => {
    let endSession: (() => void) | null = null;
    vi.spyOn(api, 'onSessionEnded').mockImplementation((listener) => {
      endSession = listener;
    });

    await renderApp();
    const hosted = makeEvent({
      id: 'sibling-ended',
      title: 'Sibling ended host event',
      isHost: true,
      hostId: member.id,
      privateVenue: 'Shared secret street',
      privateDetails: 'Shared door code',
    });
    vi.mocked(api.getEvents).mockResolvedValueOnce([hosted]);
    await signIn();
    expect(app.events).toContainEqual(hosted);
    await waitFor(() => expect(endSession).not.toBeNull());

    // Hold the public refetch so the assertion sees the reset itself, not a
    // later response that might hide a missing clear.
    let releasePublic!: (events: ReturnType<typeof makeEvent>[]) => void;
    vi.mocked(api.getEvents).mockReturnValueOnce(
      new Promise((resolve) => {
        releasePublic = resolve;
      })
    );

    await act(async () => {
      endSession?.();
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');
    expect(app.events).toHaveLength(0);
    expect(api.logout).not.toHaveBeenCalled();

    await act(async () => {
      releasePublic([makeEvent({ id: 'public-after-sibling' })]);
    });
    await waitFor(() =>
      expect(app.events.some((event) => event.id === 'public-after-sibling')).toBe(true)
    );
  });

  it('replaces the guest feed after logout and survives a failed feed request', async () => {
    await renderApp();
    await signIn();

    let resolveFeed!: (events: null) => void;
    vi.mocked(api.getEvents).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFeed = resolve;
      })
    );
    await act(async () => {
      await app.handleLogout();
    });
    const afterNullLogout = app.events;
    await act(async () => {
      resolveFeed(null);
      await Promise.resolve();
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.events).not.toBe(afterNullLogout);
    expect(app.events).toEqual([]);

    await signIn();
    let rejectFeed!: (error: Error) => void;
    vi.mocked(api.getEvents).mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectFeed = reject;
      })
    );
    await act(async () => {
      await app.handleLogout();
    });
    const afterFailedLogout = app.events;
    await act(async () => {
      rejectFeed(new Error('offline'));
      await Promise.resolve();
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.events).not.toBe(afterFailedLogout);
    expect(app.events).toEqual([]);
  });

  it('ignores public feed responses that a newer refresh superseded', async () => {
    await renderApp();
    await signIn();
    expect(notificationHandler).toBeDefined();

    let resolveFeed!: (events: ReturnType<typeof makeEvent>[]) => void;
    vi.mocked(api.getEvents).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFeed = resolve;
      })
    );
    await act(async () => {
      await app.handleLogout();
    });
    await act(async () => {
      notificationHandler?.({
        kind: 'event_changed',
        changeKind: 'EVENT_RESTORED',
        eventId: 'restored-old-event',
      });
    });
    await waitFor(() => expect(app.events.some((event) => event.id === 'e1')).toBe(true));
    await act(async () => {
      resolveFeed([makeEvent({ id: 'stale-public' })]);
      await Promise.resolve();
    });
    expect(app.events.some((event) => event.id === 'stale-public')).toBe(false);
    expect(app.events.some((event) => event.id === 'e1')).toBe(true);

    await signIn();
    let rejectFeed!: (error: Error) => void;
    vi.mocked(api.getEvents).mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectFeed = reject;
      })
    );
    await act(async () => {
      await app.handleLogout();
    });
    await act(async () => {
      notificationHandler?.({
        kind: 'event_changed',
        changeKind: 'EVENT_RESTORED',
        eventId: 'restored-event',
      });
    });
    await waitFor(() => expect(app.events.some((event) => event.id === 'e1')).toBe(true));
    await act(async () => {
      rejectFeed(new Error('offline'));
      await Promise.resolve();
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.events.some((event) => event.id === 'e1')).toBe(true);
  });

  it('clears host-only event data after account deletion and loads the public feed', async () => {
    const hosted = makeEvent({
      id: 'deleted-host-event',
      title: 'Deleted host event',
      isHost: true,
      hostId: member.id,
      privateVenue: 'Secret street 4',
      privateDetails: 'Door code 1234',
      attendees: [
        {
          id: 'a1',
          name: 'Approved guest',
          age: 30,
          avatarUrl: '',
          isVerified: true,
          deleted: false,
          status: 'APPROVED',
        },
      ],
    });
    const publicEvent = makeEvent({ id: 'public-feed', title: 'Public fika' });
    stubMemberBoundary({
      events: [hosted],
      nearbyUsers: [],
      invites: { received: [], sent: [] },
      conversations: [],
    });
    const remove = vi.spyOn(api, 'deleteAccount').mockResolvedValue({ success: true });
    vi.mocked(api.logout).mockResolvedValue(true);
    await renderWithApp(
      <>
        <ProfilePageView />
        <Probe />
      </>,
      { pathname: '/en/profile' }
    );
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    expect(app.isAuthenticated).toBe(true);
    expect(app.events).toContainEqual(hosted);

    // The deletion response clears the session, so the next feed request is
    // the public guest feed, not the deleted member's host view.
    vi.mocked(api.getEvents).mockResolvedValueOnce([publicEvent]);
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith('secret', 'en'));
    await waitFor(() => expect(app.isAuthenticated).toBe(false));
    await waitFor(() => expect(app.events.some((event) => event.id === 'public-feed')).toBe(true));
    expect(
      app.events.every(
        (event) => !event.isHost && !event.privateVenue && !event.privateDetails && !event.attendees
      )
    ).toBe(true);
    expect(screen.queryByText('Private details')).not.toBeInTheDocument();

    // A card retained by the old session cannot expose the private fields or
    // host actions once the account is gone.
    app.openEventDetail(hosted);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('Private details')).not.toBeInTheDocument();
    expect(screen.queryByText('Secret street 4')).not.toBeInTheDocument();
    expect(screen.queryByText('Door code 1234')).not.toBeInTheDocument();
    expect(screen.queryByText('Approved guests')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel event' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  });

  it('restores onboarding after a reload when the account still has no city', async () => {
    stubMemberBoundary({ user: { ...member, city: '' } });
    await renderApp();
    expect(app.isAuthenticated).toBe(true);
    expect(app.isOnboarding).toBe(true);
  });

  it('asks a returning member to accept changed guidelines and updates shared state', async () => {
    stubMemberBoundary({
      user: { ...member, guidelinesVersion: '2026-01' },
    });
    await renderApp();
    const dialog = await screen.findByRole('dialog', {
      name: 'Community guidelines have changed',
    });
    expect(app.currentUser.guidelinesVersion).toBe('2026-01');

    const accept = vi.spyOn(api, 'acceptGuidelines').mockResolvedValueOnce({
      success: true,
      user: member,
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(accept).toHaveBeenCalledWith(member.guidelinesVersion);
    expect(app.currentUser.guidelinesVersion).toBe(member.guidelinesVersion);
    expect(await screen.findAllByText('Community guidelines accepted.')).not.toHaveLength(0);
  });

  it('keeps a stale member signed in when guideline acceptance fails', async () => {
    stubMemberBoundary({
      user: { ...member, guidelinesVersion: '2026-01' },
    });
    await renderApp();
    vi.spyOn(api, 'acceptGuidelines').mockResolvedValueOnce({
      success: false,
      code: 'unavailable',
    });

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));

    expect(
      await screen.findByText(
        'Could not save your acceptance. Check your connection and try again.'
      )
    ).toBeInTheDocument();
    expect(app.isAuthenticated).toBe(true);
    expect(app.currentUser.guidelinesVersion).toBe('2026-01');
    expect(
      screen.getByRole('dialog', { name: 'Community guidelines have changed' })
    ).toBeInTheDocument();
  });

  it('keeps a failed consent sign-out inside the blocking dialog', async () => {
    stubMemberBoundary({
      user: { ...member, guidelinesVersion: '2026-01' },
    });
    await renderApp();
    const logout = vi.spyOn(api, 'logout').mockResolvedValueOnce(false);

    fireEvent.click(screen.getByRole('button', { name: 'Sign out instead' }));

    expect(
      await screen.findByText('Sign out failed. Check your connection and try again.')
    ).toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(app.isAuthenticated).toBe(true);
    expect(
      screen.queryByText('Could not sign out. Check your connection and try again.')
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: 'Community guidelines have changed' })
    ).toBeInTheDocument();
  });

  it('reports an outdated acceptance without replacing the member', async () => {
    stubMemberBoundary({
      user: { ...member, guidelinesVersion: '2026-01' },
    });
    await renderApp();
    vi.spyOn(api, 'acceptGuidelines').mockResolvedValueOnce({
      success: false,
      code: 'outdated',
    });

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));

    expect(
      await screen.findByText(
        'The guidelines changed again. Reload the page and read the newest version.'
      )
    ).toBeInTheDocument();
    expect(app.currentUser.guidelinesVersion).toBe('2026-01');
  });

  it('drops a guideline response that belongs to a previous session', async () => {
    stubMemberBoundary({
      user: { ...member, guidelinesVersion: '2026-01' },
    });
    await renderApp();
    let resolveAccept!: (value: {
      success: true;
      user: typeof member;
    }) => void;
    vi.spyOn(api, 'acceptGuidelines').mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAccept = resolve;
      })
    );

    let acceptance!: Promise<string>;
    act(() => {
      acceptance = app.handleAcceptGuidelines(member.guidelinesVersion!);
    });
    act(() => {
      app.handleSessionEnded();
    });
    await act(async () => {
      resolveAccept({ success: true, user: member });
      await expect(acceptance).resolves.toBe('failed');
    });

    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');
  });

  it('resets the session when guideline acceptance finds the session expired', async () => {
    stubMemberBoundary({
      user: { ...member, guidelinesVersion: '2026-01' },
    });
    await renderApp();
    vi.spyOn(api, 'acceptGuidelines').mockResolvedValueOnce({
      success: false,
      code: 'expired',
    });

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));

    await waitFor(() => expect(app.isAuthenticated).toBe(false));
    expect(app.currentUser.id).toBe('guest');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      (await screen.findAllByText(/Your session ended/)).length
    ).toBeGreaterThan(0);
  });

  it('refreshes nearby after a city change in the profile', async () => {
    await renderApp();
    await signIn();
    const before = vi.mocked(api.getNearbyUsers).mock.calls.length;
    vi.mocked(api.updateProfile).mockResolvedValueOnce({
      success: true,
      user: { ...member, city: 'Uppsala' },
    });
    await act(async () => {
      await app.handleUpdateProfile({ city: 'Uppsala' });
    });
    await waitFor(() =>
      expect(vi.mocked(api.getNearbyUsers).mock.calls.length).toBeGreaterThan(before)
    );
  });

  it('keeps the current radar when the nearby refresh returns nothing', async () => {
    await renderApp();
    await signIn();
    const before = app.nearbyUsers;

    vi.mocked(api.getNearbyUsers).mockResolvedValueOnce(null);
    vi.mocked(api.updateProfile).mockResolvedValueOnce({
      success: true,
      user: { ...member, city: 'Uppsala' },
    });
    await act(async () => {
      await app.handleUpdateProfile({ city: 'Uppsala' });
    });

    // A failed refresh must not wipe the list the member is looking at.
    expect(app.nearbyUsers).toEqual(before);
  });

  it('blocks the host form until the account can host', async () => {
    await renderApp();
    await signIn();
    await act(async () => {
      await app.handleAuthSuccess(
        { ...member, isVerified: false, canHostOverride: false },
        'unverified-token'
      );
    });
    app.openCreateEvent();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect((await screen.findAllByText(/Verify your email before hosting/)).length).toBeGreaterThan(0);

    await act(async () => {
      await app.handleAuthSuccess(
        { ...member, isVerified: false, canHostOverride: true },
        'approved-token'
      );
    });
    app.openCreateEvent();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('falls back to built-in copy when a locale toast string is empty', async () => {
    await renderApp();
    const saved = {
      profile: DICTIONARY.en.toastProfile,
      auth: DICTIONARY.en.authSuccessToast,
      logout: DICTIONARY.en.logoutSuccessToast,
    };
    try {
      DICTIONARY.en.toastProfile = '';
      await act(async () => {
        await app.handleUpdateProfile({ bio: 'Fallback' });
      });
      expect(
        (await screen.findAllByText('پروفایل با موفقیت ذخیره شد.')).length
      ).toBeGreaterThan(0);

      DICTIONARY.en.authSuccessToast = '';
      await act(async () => {
        await app.handleAuthSuccess(member, 'fallback-token');
      });
      expect(
        (await screen.findAllByText('ورود با موفقیت انجام شد!')).length
      ).toBeGreaterThan(0);

      DICTIONARY.en.logoutSuccessToast = '';
      await act(async () => {
        await app.handleLogout();
      });
      expect(
        (await screen.findAllByText('با موفقیت خارج شدید.')).length
      ).toBeGreaterThan(0);
    } finally {
      DICTIONARY.en.toastProfile = saved.profile;
      DICTIONARY.en.authSuccessToast = saved.auth;
      DICTIONARY.en.logoutSuccessToast = saved.logout;
    }
  });

  it('keeps the session visible when the server logout fails', async () => {
    await renderApp();
    await signIn();
    vi.mocked(api.logout).mockResolvedValueOnce(false);

    await act(async () => {
      await expect(app.handleLogout()).resolves.toBe(false);
    });
    expect(app.isAuthenticated).toBe(true);
    expect(app.currentUser.id).not.toBe('guest');
    expect(screen.getAllByText(/Could not sign out|خروج انجام نشد/).length).toBeGreaterThan(0);
  });

  it('keeps body tokens when the capability probe fails before logout', async () => {
    stubMemberBoundary({ mockLogout: false, resetTransport: true });
    await renderApp();
    await signIn();
    api.setTokens('probe-access', 'probe-refresh');
    const fetchMock = vi.fn().mockRejectedValue(new Error('capability probe down'));
    vi.stubGlobal('fetch', fetchMock);

    try {
      await act(async () => {
        await expect(app.handleLogout()).resolves.toBe(false);
      });

      expect(app.isAuthenticated).toBe(true);
      expect(api.getAuthTransportError()).toMatch(/Could not read the API auth capability/);
      expect(api.getToken()).toBe('probe-access');
      expect(getInMemoryRefreshToken()).toBe('probe-refresh');
      expect(localStorage.getItem('tills_token')).toBe('probe-access');
      expect(localStorage.getItem('tills_refresh')).toBe('probe-refresh');

      const urls = fetchMock.mock.calls.map(([url]) => String(url));
      expect(urls.filter((url) => url.endsWith('/auth/capabilities'))).toHaveLength(1);
      expect(urls.some((url) => url.endsWith('/auth/logout'))).toBe(false);
      expect(screen.getAllByText(/Could not sign out|خروج انجام نشد/).length).toBeGreaterThan(0);
    } finally {
      api.setTokens(null, null);
      api.isOnline = true;
      vi.unstubAllGlobals();
    }
  });

  it('does not clear a jsdom cookie marker when the capability probe fails before logout', async () => {
    stubMemberBoundary({ mockLogout: false, resetTransport: true });
    await renderApp();
    await signIn();
    // jsdom cannot create the real HttpOnly cookie or exercise cookie-mode
    // logout. This marker only proves that a failed probe returns false, sends
    // no /auth/logout request, and leaves the marker in document.cookie. It
    // does not cover cookie transport, and no browser test covers a failed
    // capability probe during logout in cookie mode.
    document.cookie = 'tills_refresh=probe-cookie; path=/';
    const fetchMock = vi.fn().mockRejectedValue(new Error('capability probe down'));
    vi.stubGlobal('fetch', fetchMock);

    try {
      await act(async () => {
        await expect(app.handleLogout()).resolves.toBe(false);
      });

      expect(app.isAuthenticated).toBe(true);
      expect(api.getAuthTransportError()).toMatch(/Could not read the API auth capability/);
      expect(document.cookie).toContain('tills_refresh=probe-cookie');

      const urls = fetchMock.mock.calls.map(([url]) => String(url));
      expect(urls.filter((url) => url.endsWith('/auth/capabilities'))).toHaveLength(1);
      expect(urls.some((url) => url.endsWith('/auth/logout'))).toBe(false);
      expect(screen.getAllByText(/Could not sign out|خروج انجام نشد/).length).toBeGreaterThan(0);
    } finally {
      document.cookie = 'tills_refresh=; Max-Age=0; path=/';
      api.isOnline = true;
      vi.unstubAllGlobals();
    }
  });

  it('signs out every device only after the server confirms it', async () => {
    await renderApp();
    await signIn();
    const logoutAll = vi.spyOn(api, 'logoutAll').mockResolvedValueOnce('failed');

    await act(async () => {
      await expect(app.handleLogoutAll()).resolves.toBe('failed');
    });
    expect(app.isAuthenticated).toBe(true);
    expect(app.currentUser.id).not.toBe('guest');
    expect(screen.queryByText('All devices were signed out.')).not.toBeInTheDocument();

    logoutAll.mockResolvedValueOnce('success');
    await act(async () => {
      await expect(app.handleLogoutAll()).resolves.toBe('success');
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');
    expect(await screen.findAllByText('All devices were signed out.')).not.toHaveLength(0);
  });

  it('never claims all devices signed out when the current session already expired', async () => {
    await renderApp();
    await signIn();
    vi.spyOn(api, 'logoutAll').mockResolvedValueOnce('expired');

    await act(async () => {
      await expect(app.handleLogoutAll()).resolves.toBe('expired');
    });
    expect(app.isAuthenticated).toBe(false);
    expect(app.currentUser.id).toBe('guest');
    expect(screen.queryByText('All devices were signed out.')).not.toBeInTheDocument();
    expect(
      (await screen.findAllByText(/Your session already ended/)).length
    ).toBeGreaterThan(0);
  });

  it.each(['fa', 'sv'] as const)('localizes guest gating and host verification in %s', async (lang) => {
    await renderApp(`/${lang}/events`);
    app.openCreateEvent();
    expect(
      (
        await screen.findAllByText(
          lang === 'fa'
            ? 'برای ثبت و میزبانی رویداد جدید ابتدا وارد حساب خود شوید.'
            : 'Logga in först för att skapa ett evenemang.'
        )
      ).length
    ).toBeGreaterThan(0);
    fireEvent.click(
      screen.getByRole('button', { name: lang === 'fa' ? 'بستن' : 'Stäng' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await signIn();
    vi.mocked(api.createEvent).mockResolvedValueOnce({ code: 'HOST_VERIFICATION_REQUIRED' });
    await act(async () => {
      await app.handleCreateEvent({
        title: 'Needs verification',
        startsAt: new Date(Date.now() + 1000).toISOString(),
      });
    });
    expect(
      (
        await screen.findAllByText(
          lang === 'fa'
            ? /برای ساخت ایونت ابتدا ایمیل خود را تأیید کنید/
            : /Verifiera din e-post innan du skapar ett evenemang/
        )
      ).length
    ).toBeGreaterThan(0);
  });

  it('keeps state when post-auth loaders return null and handles empty discovery', async () => {
    await renderApp();
    vi.mocked(api.getEvents).mockResolvedValue(null);
    vi.mocked(api.getNearbyUsers).mockResolvedValue(null);
    vi.mocked(api.getInvites).mockResolvedValue(null);
    vi.mocked(api.getConversations).mockResolvedValue(null);
    vi.mocked(api.getNotifications).mockResolvedValue(null);
    await signIn();
    expect(app.isAuthenticated).toBe(true);

    const fresh: User = { ...member, id: 'empty-discovery', city: '', interests: [] };
    await act(async () => {
      await app.handleAuthSuccess(fresh, 'new-token', true);
    });
    expect(app.isOnboarding).toBe(true);
    expect(app.currentUser.id).toBe('empty-discovery');
  });

  it('localizes a failed profile save and guest gating in Persian', async () => {
    await renderApp('/fa/events');
    app.openUserProfile(other);
    expect(
      (
        await screen.findAllByText(
          'برای انجام این کار ابتدا وارد حساب کاربری خود شوید.'
        )
      ).length
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await signIn();
    vi.mocked(api.updateProfile).mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleUpdateProfile({ bio: 'new bio' });
    });
    expect(app.currentUser.bio).toBe(member.bio);
    expect(
      (
        await screen.findAllByText('ذخیره پروفایل ناموفق بود.')
      ).length
    ).toBeGreaterThan(0);
  });

  it('saves a chosen preset avatar through the onboarding UI', async () => {
    await renderApp();
    await signIn();
    const fresh: User = { ...member, id: 'avatar-user', city: '', interests: [], bio: '' };
    await act(async () => {
      await app.handleAuthSuccess(fresh, 'new-token', true);
    });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Stockholm' } });
    fireEvent.click(screen.getByRole('button', { name: 'Coffee / Fika' }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Choose profile picture 2' }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /done/i }));
    await waitFor(() => expect(app.isOnboarding).toBe(false));
    expect(api.updateProfile).toHaveBeenLastCalledWith(
      expect.objectContaining({ avatarUrl: AVATAR_PRESETS[1] })
    );
    expect(app.currentUser.avatarUrl).toBe(AVATAR_PRESETS[1]);
  });

});
