import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { loadMemberSnapshot } from '@/context/app/sessionData';
import { makeEvent } from './support/harness';

describe('loadMemberSnapshot', () => {
  afterEach(() => vi.restoreAllMocks());

  it('applies nothing when the session changed while the requests were in flight', async () => {
    vi.spyOn(api, 'getEvents').mockResolvedValue([]);
    vi.spyOn(api, 'getNearbyUsers').mockResolvedValue({ users: [], locationUnknown: false });
    vi.spyOn(api, 'getInvites').mockResolvedValue({ received: [], sent: [] });
    vi.spyOn(api, 'getConversations').mockResolvedValue([]);
    vi.spyOn(api, 'getNotifications').mockResolvedValue({ items: [], unreadCount: 0 });

    const setEvents = vi.fn();
    const applyNearby = vi.fn();
    const setNearbyError = vi.fn();
    const setInvites = vi.fn();
    const setInvitesError = vi.fn();
    const setConversationsError = vi.fn();
    const setNotifications = vi.fn();
    const setUnreadNotifications = vi.fn();
    const openConversations = vi.fn().mockResolvedValue(undefined);

    await loadMemberSnapshot({
      isCurrent: () => false,
      isFeedCurrent: () => true,
      setEvents,
      applyNearby,
      setNearbyError,
      setInvites,
      setInvitesError,
      setConversationsError,
      setNotifications,
      setUnreadNotifications,
      openConversations,
    });

    expect(setEvents).not.toHaveBeenCalled();
    expect(applyNearby).not.toHaveBeenCalled();
    expect(setNearbyError).not.toHaveBeenCalled();
    expect(setInvites).not.toHaveBeenCalled();
    expect(setInvitesError).not.toHaveBeenCalled();
    expect(setConversationsError).not.toHaveBeenCalled();
    expect(setNotifications).not.toHaveBeenCalled();
    expect(setUnreadNotifications).not.toHaveBeenCalled();
    expect(openConversations).not.toHaveBeenCalled();
  });

  it('applies the fulfilled endpoints when another endpoint rejects', async () => {
    const event = makeEvent({ id: 'e1' });
    vi.spyOn(api, 'getEvents').mockResolvedValue([event]);
    vi.spyOn(api, 'getNearbyUsers').mockRejectedValue(new Error('nearby offline'));
    vi.spyOn(api, 'getInvites').mockResolvedValue({ received: [], sent: [] });
    vi.spyOn(api, 'getConversations').mockRejectedValue(new Error('chat offline'));
    vi.spyOn(api, 'getNotifications').mockResolvedValue({ items: [], unreadCount: 7 });

    const setEvents = vi.fn();
    const applyNearby = vi.fn();
    const setNearbyError = vi.fn();
    const setInvites = vi.fn();
    const setInvitesError = vi.fn();
    const setConversationsError = vi.fn();
    const setNotifications = vi.fn();
    const setUnreadNotifications = vi.fn();
    const openConversations = vi.fn().mockResolvedValue(undefined);

    await loadMemberSnapshot({
      isCurrent: () => true,
      isFeedCurrent: () => true,
      setEvents,
      applyNearby,
      setNearbyError,
      setInvites,
      setInvitesError,
      setConversationsError,
      setNotifications,
      setUnreadNotifications,
      openConversations,
    });

    expect(setEvents).toHaveBeenCalledWith([event]);
    expect(applyNearby).not.toHaveBeenCalled();
    expect(setNearbyError).toHaveBeenCalledWith(true);
    expect(setInvites).toHaveBeenCalledWith({ received: [], sent: [] });
    expect(setInvitesError).toHaveBeenCalledWith(false);
    expect(setConversationsError).toHaveBeenCalledWith(true);
    expect(setNotifications).toHaveBeenCalledWith([]);
    expect(setUnreadNotifications).toHaveBeenCalledWith(7);
    expect(openConversations).not.toHaveBeenCalled();
  });
});
