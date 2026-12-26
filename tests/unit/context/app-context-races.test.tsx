import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import type { EventItem, InviteItem, User } from '@/lib/types';
import { makeEvent, member } from '../support/harness';
import {
  app,
  conversation,
  other,
  renderApp,
  resetAppContextTest,
  signIn,
} from '../support/app-context';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function ready() {
  await renderApp();
  await signIn();
}

async function logout() {
  await act(async () => {
    await app.handleLogout();
  });
  expect(app.isAuthenticated).toBe(false);
}

describe('AppProvider late responses after a session change', () => {
  beforeEach(resetAppContextTest);

  it('drops a late refreshed member after sign-out', async () => {
    await ready();
    const pending = deferred<User | null>();
    vi.spyOn(api, 'getMe').mockReturnValueOnce(pending.promise);

    const refresh = app.refreshCurrentUser();
    await logout();
    pending.resolve({ ...member, name: 'Late Member' });
    await act(async () => {
      await expect(refresh).resolves.toBeNull();
    });

    expect(app.currentUser.id).toBe('guest');
    expect(app.isAuthenticated).toBe(false);
  });

  it('drops late nearby, conversation and invite refreshes after sign-out', async () => {
    await ready();

    const nearby = deferred<Awaited<ReturnType<typeof api.getNearbyUsers>>>();
    vi.mocked(api.getNearbyUsers).mockReturnValueOnce(nearby.promise);
    const nearbyRefresh = app.refreshNearby();

    const conversations = deferred<Awaited<ReturnType<typeof api.getConversations>>>();
    vi.mocked(api.getConversations).mockReturnValueOnce(conversations.promise);
    const conversationsRefresh = app.refreshConversations();

    const invites = deferred<Awaited<ReturnType<typeof api.getInvites>>>();
    vi.mocked(api.getInvites).mockReturnValueOnce(invites.promise);
    const invitesRefresh = app.refreshInvites();

    await logout();
    nearby.resolve({ users: [other], locationUnknown: false });
    conversations.resolve([conversation]);
    invites.resolve({ received: [{ id: 'late' } as InviteItem], sent: [] });
    await act(async () => {
      await Promise.all([nearbyRefresh, conversationsRefresh, invitesRefresh]);
    });

    expect(app.nearbyUsers).toEqual([]);
    expect(app.conversations).toEqual([]);
    expect(app.conversationsError).toBe(false);
    expect(app.invites).toEqual({ received: [], sent: [] });
    expect(app.invitesError).toBe(false);
  });

  it('drops late profile updates, toggles and onboarding after sign-out', async () => {
    await ready();

    const update = deferred<Awaited<ReturnType<typeof api.updateProfile>>>();
    vi.mocked(api.updateProfile).mockReturnValueOnce(update.promise);
    const updating = app.handleUpdateProfile({ bio: 'Late bio' });
    await logout();
    update.resolve({ success: true, user: { ...member, bio: 'Late bio' } });
    await act(async () => {
      await updating;
    });
    expect(app.currentUser.id).toBe('guest');

    await signIn();
    const privateMode = deferred<Awaited<ReturnType<typeof api.updateProfile>>>();
    vi.mocked(api.updateProfile).mockReturnValueOnce(privateMode.promise);
    let togglingPrivate!: Promise<void>;
    await act(async () => {
      togglingPrivate = app.handleTogglePrivateMode(true);
      await Promise.resolve();
    });
    await logout();
    privateMode.resolve({ success: true, user: { ...member, isPrivateMode: true } });
    await act(async () => {
      await togglingPrivate;
    });
    expect(app.currentUser.id).toBe('guest');

    await signIn();
    const hosting = deferred<Awaited<ReturnType<typeof api.updateProfile>>>();
    vi.mocked(api.updateProfile).mockReturnValueOnce(hosting.promise);
    let togglingHosting!: Promise<void>;
    await act(async () => {
      togglingHosting = app.handleToggleHosting(true);
      await Promise.resolve();
    });
    await logout();
    hosting.resolve({ success: true, user: { ...member, isHosting: true } });
    await act(async () => {
      await togglingHosting;
    });
    expect(app.currentUser.id).toBe('guest');
  });

  it('drops a late invite acceptance at every awaited step', async () => {
    // Sign-out while acceptInvite is in flight.
    await ready();
    const accept = deferred<Awaited<ReturnType<typeof api.acceptInvite>>>();
    vi.mocked(api.acceptInvite).mockReturnValueOnce(accept.promise);
    let pending!: Promise<boolean>;
    await act(async () => {
      pending = app.handleAcceptInvite('i1');
      await Promise.resolve();
    });
    await logout();
    accept.resolve({ success: true, conversationId: 'c1' });
    await act(async () => {
      await expect(pending).resolves.toBe(false);
    });
    expect(app.activeConvId).toBeNull();
    expect(app.conversations).toEqual([]);

    // Sign-out while the accepted event invite refreshes the feed.
    await signIn();
    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: true, conversationId: 'c1' });
    const events = deferred<EventItem[] | null>();
    vi.mocked(api.getEvents).mockReturnValueOnce(events.promise);
    await act(async () => {
      pending = app.handleAcceptInvite('i1');
      await Promise.resolve();
      await Promise.resolve();
    });
    await logout();
    events.resolve([makeEvent({ id: 'stale-event' })]);
    await act(async () => {
      await expect(pending).resolves.toBe(false);
    });
    expect(app.events.map((event) => event.id)).not.toContain('stale-event');

    // Sign-out while the conversation list is loading.
    await signIn();
    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: true, conversationId: 'c1' });
    const convs = deferred<Awaited<ReturnType<typeof api.getConversations>>>();
    vi.mocked(api.getConversations).mockReturnValueOnce(convs.promise);
    await act(async () => {
      pending = app.handleAcceptInvite('i1');
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    await logout();
    convs.resolve([{ ...conversation, id: 'stale-conv' }]);
    await act(async () => {
      await expect(pending).resolves.toBe(false);
    });
    expect(app.conversations).toEqual([]);
    expect(app.activeConvId).toBeNull();

    // Sign-out while opening the accepted conversation thread.
    await signIn();
    const freshConversation = { ...conversation, id: 'c-fresh', unreadCount: 2 };
    vi.mocked(api.acceptInvite).mockResolvedValueOnce({
      success: true,
      conversationId: 'c-fresh',
    });
    vi.mocked(api.getConversations).mockResolvedValueOnce([freshConversation]);
    const page = deferred<Awaited<ReturnType<typeof api.getMessagePage>>>();
    vi.mocked(api.getMessagePage).mockReturnValueOnce(page.promise);
    await act(async () => {
      pending = app.handleAcceptInvite('i1');
      for (let i = 0; i < 6; i++) await Promise.resolve();
    });
    expect(api.getMessagePage).toHaveBeenCalledWith('c-fresh');
    await logout();
    page.resolve({ messages: [], hasMore: false, nextCursor: null });
    await act(async () => {
      await expect(pending).resolves.toBe(false);
    });
    expect(app.activeConvId).toBeNull();
  });

  it('keeps a newer feed when the accepted-invite event refresh is stale', async () => {
    await ready();
    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: true, conversationId: 'c1' });
    const stale = deferred<EventItem[] | null>();
    vi.mocked(api.getEvents).mockReturnValueOnce(stale.promise);

    let pending!: Promise<boolean>;
    await act(async () => {
      pending = app.handleAcceptInvite('i1');
      await Promise.resolve();
      await Promise.resolve();
    });
    const fresh = makeEvent({ id: 'fresh-feed' });
    vi.mocked(api.getEvents).mockResolvedValueOnce([fresh]);
    await act(async () => {
      await app.refreshCurrentView();
    });
    stale.resolve([makeEvent({ id: 'stale-invite-feed' })]);
    await act(async () => {
      await expect(pending).resolves.toBe(true);
    });

    expect(app.events.map((event) => event.id)).toEqual([fresh.id]);
  });

  it('drops late block and unblock work after sign-out', async () => {
    // Sign-out while the block request is in flight.
    await ready();
    const block = deferred<boolean>();
    vi.mocked(api.blockUser).mockReturnValueOnce(block.promise);
    const blocking = app.handleBlockUser('u2', true);
    await logout();
    block.resolve(true);
    await act(async () => {
      await expect(blocking).resolves.toBe(false);
    });
    expect(app.currentUser.id).toBe('guest');

    // Sign-out while the post-block refresh is in flight.
    await signIn();
    const blockEvents = deferred<EventItem[] | null>();
    vi.mocked(api.getEvents).mockReturnValueOnce(blockEvents.promise);
    let pending!: Promise<boolean>;
    await act(async () => {
      pending = app.handleBlockUser('u2', true);
      await Promise.resolve();
      await Promise.resolve();
    });
    await logout();
    blockEvents.resolve([makeEvent({ id: 'stale-block-feed' })]);
    await act(async () => {
      await expect(pending).resolves.toBe(false);
    });
    expect(app.events.map((event) => event.id)).not.toContain('stale-block-feed');

    // Sign-out while the post-unblock refresh is in flight.
    await signIn();
    const unblockEvents = deferred<EventItem[] | null>();
    vi.mocked(api.getEvents).mockReturnValueOnce(unblockEvents.promise);
    await act(async () => {
      pending = app.handleBlockUser('u2', false);
      await Promise.resolve();
      await Promise.resolve();
    });
    await logout();
    unblockEvents.resolve([makeEvent({ id: 'stale-unblock-feed' })]);
    await act(async () => {
      await expect(pending).resolves.toBe(false);
    });
    expect(app.events.map((event) => event.id)).not.toContain('stale-unblock-feed');
  });

  it('keeps a newer feed when the post-block refresh is stale', async () => {
    await ready();
    const stale = deferred<EventItem[] | null>();
    vi.mocked(api.getEvents).mockReturnValueOnce(stale.promise);
    let pending!: Promise<boolean>;
    await act(async () => {
      pending = app.handleBlockUser('u2', true);
      await Promise.resolve();
      await Promise.resolve();
    });

    const fresh = makeEvent({ id: 'fresh-block-feed' });
    vi.mocked(api.getEvents).mockResolvedValueOnce([fresh]);
    await act(async () => {
      await app.refreshCurrentView();
    });
    stale.resolve([makeEvent({ id: 'stale-block-feed' })]);
    await act(async () => {
      await expect(pending).resolves.toBe(true);
    });

    expect(app.events.map((event) => event.id)).toEqual([fresh.id]);
  });

  it('drops a logout and logout-all that finish after the next member signed in', async () => {
    await ready();
    const logoutPending = deferred<boolean>();
    vi.mocked(api.logout).mockReturnValueOnce(logoutPending.promise);
    let signingOut!: Promise<boolean>;
    await act(async () => {
      signingOut = app.handleLogout();
      await Promise.resolve();
    });
    await act(async () => {
      await app.handleAuthSuccess(member, 'next-session');
    });
    await act(async () => {
      logoutPending.resolve(true);
      await expect(signingOut).resolves.toBe(false);
    });
    expect(app.isAuthenticated).toBe(true);

    const logoutAllPending = deferred<'success' | 'expired' | 'failed'>();
    vi.spyOn(api, 'logoutAll').mockReturnValueOnce(logoutAllPending.promise);
    let allOut!: Promise<'success' | 'expired' | 'failed'>;
    await act(async () => {
      allOut = app.handleLogoutAll();
      await Promise.resolve();
    });
    await act(async () => {
      await app.handleAuthSuccess({ ...member, id: 'u4' }, 'third-session');
    });
    await act(async () => {
      logoutAllPending.resolve('success');
      await expect(allOut).resolves.toBe('failed');
    });
    expect(app.isAuthenticated).toBe(true);
  });

  it('drops a connection-retry detail refresh after the session changed', async () => {
    await ready();
    const event = makeEvent({ id: 'refresh-detail', privateVenue: null });
    await act(async () => {
      app.openEventDetail(event);
      await Promise.resolve();
    });
    const pending = deferred<EventItem | null>();
    vi.mocked(api.getEventById).mockReturnValueOnce(pending.promise);
    let refreshing!: Promise<void>;
    await act(async () => {
      refreshing = app.refreshCurrentView();
      await Promise.resolve();
    });

    await act(async () => {
      await app.handleAuthSuccess(member, 'other-session');
    });
    await act(async () => {
      pending.resolve({ ...event, privateVenue: 'Leaked address' });
      await refreshing;
    });
    expect(app.selectedEvent?.privateVenue ?? null).toBeNull();
  });
});
