import { act, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import type { InviteItem, InvitePlan } from '@/lib/types';
import { makeEvent, member } from '../support/harness';
import {
  app,
  conversation,
  other,
  pendingInvite,
  renderApp,
  resetAppContextTest,
  sentInvite,
  signIn,
} from '../support/app-context';

async function ready() {
  await renderApp();
  await signIn();
}

describe('AppProvider invites, profile and moderation', () => {
  beforeEach(resetAppContextTest);

  it('sends event and plan invites with optimistic rollback', async () => {
    await ready();
    await act(async () => {
      await app.ensureNearbyLoaded();
    });
    const sendInvite = vi.mocked(api.sendInvite);
    const sentBeforeEvent = app.invites.sent.length;
    await act(async () => {
      await app.handleSendEventInvite('u2', 'e1');
    });
    expect(sendInvite).toHaveBeenCalledWith({ recipientId: 'u2', type: 'EVENT', eventId: 'e1' });
    expect(app.invites.sent.length).toBe(sentBeforeEvent + 1);

    sendInvite.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleSendEventInvite('u2', 'e1');
    });
    expect(app.invites.sent.length).toBe(sentBeforeEvent + 1);

    await act(async () => {
      await app.handleSendEventInvite('missing', 'e1');
    });
    expect(sendInvite).toHaveBeenCalledTimes(2);

    const plan: InvitePlan = {
      type: 'Coffee / Fika',
      when: 'Tomorrow',
      location: 'Cafe',
      note: 'Bring a poem',
    };
    const sentBeforePlan = app.invites.sent.length;
    await act(async () => {
      await app.handleSendPlanInvite('u2', plan);
    });
    expect(sendInvite).toHaveBeenCalledWith({
      recipientId: 'u2',
      type: 'PLAN',
      planType: plan.type,
      planWhen: plan.when,
      planLocation: plan.location,
      planNote: plan.note,
    });
    expect(app.invites.sent.length).toBe(sentBeforePlan + 1);

    sendInvite.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleSendPlanInvite('u2', plan);
    });
    expect(app.invites.sent.length).toBe(sentBeforePlan + 1);
    await act(async () => {
      await app.handleSendPlanInvite('missing', plan);
    });
  });

  it('accepts and declines incoming invites with conversation selection', async () => {
    await ready();
    const accept = vi.mocked(api.acceptInvite);
    accept.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleAcceptInvite('i1');
    });
    expect(app.invites.received[0].status).toBe('PENDING');

    accept.mockResolvedValueOnce({ success: true, conversationId: 'c1' });
    await act(async () => {
      await app.handleAcceptInvite('i1');
    });
    expect(app.invites.received[0].status).toBe('ACCEPTED');
    expect(app.activeConvId).toBe('c1');

    accept.mockResolvedValueOnce({ success: true });
    vi.mocked(api.getConversations).mockResolvedValueOnce([
      { ...conversation, id: 'c2', participant: other },
    ]);
    await act(async () => {
      await app.handleAcceptInvite('i1');
    });
    expect(app.activeConvId).toBe('c2');

    accept.mockResolvedValueOnce({ success: true });
    vi.mocked(api.getConversations).mockResolvedValueOnce(null);
    await act(async () => {
      await app.handleAcceptInvite('i1');
    });
    expect(app.invites.received[0].status).toBe('ACCEPTED');

    await act(async () => {
      await app.handleAcceptInvite('missing');
    });

    // The accepted id is now terminal here. Decline a different invitation so
    // the test does not ask the server to reverse a committed accept.
    const secondInvite: InviteItem = {
      ...pendingInvite,
      id: 'i2',
      sender: { ...other, id: 'u3', name: 'Kim' },
    };
    vi.mocked(api.getInvites).mockResolvedValueOnce({
      received: [pendingInvite, secondInvite],
      sent: [sentInvite],
    });
    await act(async () => {
      await app.refreshInvites();
    });

    const decline = vi.mocked(api.declineInvite);
    decline.mockResolvedValueOnce(false);
    await act(async () => {
      await app.handleDeclineInvite('i2');
    });
    expect(app.invites.received.find((invite) => invite.id === 'i2')?.status).toBe(
      'PENDING'
    );
    decline.mockResolvedValueOnce(true);
    await act(async () => {
      await app.handleDeclineInvite('i2');
    });
    expect(app.invites.received.find((invite) => invite.id === 'i2')?.status).toBe(
      'DECLINED'
    );
  });

  it('keeps a committed decision when a stale invite snapshot returns PENDING', async () => {
    await ready();
    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: true });
    await act(async () => {
      await app.handleAcceptInvite('i1');
    });
    expect(app.invites.received[0].status).toBe('ACCEPTED');
    expect(app.pendingInvitesCount).toBe(0);

    vi.mocked(api.getInvites).mockResolvedValueOnce({
      received: [{ ...pendingInvite, status: 'PENDING' }],
      sent: [{ ...sentInvite, status: 'PENDING' }],
    });
    await act(async () => {
      await app.refreshInvites();
    });

    expect(app.invites.received[0].status).toBe('ACCEPTED');
    expect(app.pendingInvitesCount).toBe(0);
  });

  it('refreshes the feed card after accepting an EVENT invite', async () => {
    await ready();
    const updated = makeEvent({ id: 'e1', isGoing: true, attendeeCount: 8 });
    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: true, conversationId: 'c1' });
    vi.mocked(api.getEvents).mockResolvedValueOnce([updated]);
    const feedCalls = vi.mocked(api.getEvents).mock.calls.length;

    await act(async () => {
      await app.handleAcceptInvite('i1');
    });

    expect(vi.mocked(api.getEvents).mock.calls.length).toBe(feedCalls + 1);
    expect(app.events.find((event) => event.id === 'e1')).toMatchObject({
      isGoing: true,
      attendeeCount: 8,
    });
  });

  it('accepts a plan invite without refetching the event feed', async () => {
    const planInvite: InviteItem = {
      id: 'plan-1',
      type: 'PLAN',
      status: 'PENDING',
      sender: other,
      plan: { type: 'Coffee / Fika', when: 'Tomorrow', location: 'Cafe' },
    };
    await renderApp();
    vi.mocked(api.getInvites).mockResolvedValueOnce({ received: [planInvite], sent: [] });
    await signIn();
    expect(app.invites.received[0].id).toBe('plan-1');

    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: true });
    const feedCalls = vi.mocked(api.getEvents).mock.calls.length;
    await act(async () => {
      await app.handleAcceptInvite('plan-1');
    });

    expect(app.invites.received[0].status).toBe('ACCEPTED');
    expect(vi.mocked(api.getEvents).mock.calls.length).toBe(feedCalls);
  });

  it('keeps the cached feed when an accepted event invite cannot refresh it', async () => {
    await ready();
    const before = app.events;
    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEvents).mockResolvedValueOnce(null);

    await act(async () => {
      await app.handleAcceptInvite('i1');
    });

    expect(app.invites.received[0].status).toBe('ACCEPTED');
    expect(app.events).toEqual(before);
  });

  it('localizes a failed invite acceptance in Swedish', async () => {
    await renderApp('/sv/events');
    await signIn();
    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: false });

    await act(async () => {
      await app.handleAcceptInvite('i1');
    });

    expect(app.invites.received[0].status).toBe('PENDING');
    expect(
      (
        await screen.findAllByText('Det gick inte att acceptera inbjudan. Försök igen.')
      ).length
    ).toBeGreaterThan(0);
  });

  it('shows the API refusal reason for an invitation', async () => {
    await ready();
    await act(async () => {
      await app.ensureNearbyLoaded();
    });
    const sendInvite = vi.mocked(api.sendInvite);

    sendInvite.mockResolvedValueOnce({
      success: false,
      code: 'INVITE_ALREADY_PENDING',
      message: 'There is already a pending invitation between you two',
    });
    await act(async () => {
      await app.handleSendEventInvite('u2', 'e1');
    });
    expect(
      (await screen.findAllByText('There is already a pending invitation between you two.'))
        .length
    ).toBeGreaterThan(0);

    sendInvite.mockResolvedValueOnce({
      success: false,
      code: 'RECIPIENT_BLOCKED',
      message: 'This member is not available',
    });
    await act(async () => {
      await app.handleSendPlanInvite('u2', {
        type: 'Coffee / Fika',
        when: 'Tomorrow',
        location: 'Cafe',
        note: '',
      });
    });
    expect((await screen.findAllByText('You cannot invite this member.')).length).toBeGreaterThan(
      0
    );

    sendInvite.mockResolvedValueOnce({
      success: false,
      code: 'RECIPIENT_PRIVATE',
      message: 'This member is not accepting invitations',
    });
    await act(async () => {
      await app.handleSendPlanInvite('u2', {
        type: 'Coffee / Fika',
        when: 'Tomorrow',
        location: 'Cafe',
        note: '',
      });
    });
    expect(
      (await screen.findAllByText('This member is not accepting invitations right now.')).length
    ).toBeGreaterThan(0);

    sendInvite.mockResolvedValueOnce({
      success: false,
      code: 'EVENT_CANCELLED',
      message: 'This event was cancelled',
    });
    await act(async () => {
      await app.handleSendEventInvite('u2', 'e1');
    });
    expect((await screen.findAllByText('This event was cancelled.')).length).toBeGreaterThan(0);
  });

  it('invites a member opened from a detail view even when nearby does not list them', async () => {
    await ready();
    const known = { ...other, id: 'u9', name: 'Known member' };
    expect(app.nearbyUsers.some((user) => user.id === 'u9')).toBe(false);
    app.openUserProfile(known);
    await screen.findByRole('dialog', { name: 'Known member' });

    const sendInvite = vi.mocked(api.sendInvite);
    await act(async () => {
      await app.handleSendEventInvite('u9', 'e1');
    });
    expect(sendInvite).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: 'u9', type: 'EVENT', eventId: 'e1' })
    );
  });

  it('keeps the feed when a block refresh returns no data', async () => {
    await ready();
    await act(async () => {
      await app.ensureNearbyLoaded();
    });
    const eventsBefore = app.events;
    const invitesBefore = app.invites;
    const hosted = makeEvent({ id: 'host-e', hostId: 'u2', title: 'Host event' });
    vi.mocked(api.getEventById).mockResolvedValueOnce(hosted);
    app.openEventDetail(hosted);
    await screen.findByRole('dialog', { name: 'Host event' });

    vi.mocked(api.getEvents).mockResolvedValueOnce(null);
    vi.mocked(api.getInvites).mockResolvedValueOnce(null);
    await act(async () => {
      await app.handleBlockUser('u2', true);
    });

    expect(app.events).toBe(eventsBefore);
    expect(app.invites).toEqual(invitesBefore);
    expect(app.nearbyUsers.some((user) => user.id === 'u2')).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps existing events and invites when unblocking returns no refresh data', async () => {
    await ready();
    const eventsBefore = app.events;
    const invitesBefore = app.invites;
    vi.mocked(api.unblockUser).mockResolvedValueOnce(true);
    vi.mocked(api.getEvents).mockResolvedValueOnce(null);
    vi.mocked(api.getInvites).mockResolvedValueOnce(null);

    await act(async () => {
      await app.handleBlockUser('u2', false);
    });

    expect(app.events).toEqual(eventsBefore);
    expect(app.invites).toEqual(invitesBefore);
    expect((await screen.findAllByText('Member unblocked.')).length).toBeGreaterThan(0);
  });

  it('restores feed, invites and nearby users after unblocking a member', async () => {
    await ready();
    vi.mocked(api.blockUser).mockResolvedValueOnce(true);
    await act(async () => {
      await app.handleBlockUser('u2', true);
    });
    expect(app.events.some((event) => event.hostId === 'u2')).toBe(false);
    expect(app.invites.received.some((invite) => invite.sender?.id === 'u2')).toBe(false);

    const restoredEvent = makeEvent({ id: 'restored-host-event', hostId: 'u2' });
    vi.mocked(api.unblockUser).mockResolvedValueOnce(true);
    vi.mocked(api.getEvents).mockResolvedValueOnce([restoredEvent]);
    vi.mocked(api.getInvites).mockResolvedValueOnce({
      received: [pendingInvite],
      sent: [sentInvite],
    });
    vi.mocked(api.getNearbyUsers).mockResolvedValueOnce({
      users: [other],
      locationUnknown: false,
    });

    await act(async () => {
      await app.handleBlockUser('u2', false);
    });

    await waitFor(() =>
      expect(app.events.some((event) => event.id === 'restored-host-event')).toBe(true)
    );
    expect(app.invites.received.some((invite) => invite.sender?.id === 'u2')).toBe(true);
    await waitFor(() => expect(app.nearbyUsers.some((user) => user.id === 'u2')).toBe(true));
  });

  it('rolls back only the failing invite and localizes the error in Persian', async () => {
    const second = {
      ...pendingInvite,
      id: 'i2',
      sender: { ...other, id: 'u3', name: 'Kim' },
    };
    vi.mocked(api.getInvites).mockResolvedValueOnce({
      received: [pendingInvite, second],
      sent: [sentInvite],
    });
    await renderApp('/fa/events');
    await signIn();
    expect(app.invites.received).toHaveLength(2);

    vi.mocked(api.acceptInvite).mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleAcceptInvite('i1');
    });
    expect(app.invites.received.map((invite) => invite.status)).toEqual(['PENDING', 'PENDING']);
    expect((await screen.findAllByText('پذیرش دعوت ناموفق بود. دوباره تلاش کنید.')).length).toBeGreaterThan(0);

    vi.mocked(api.declineInvite).mockResolvedValueOnce(false);
    await act(async () => {
      await app.handleDeclineInvite('i1');
    });
    expect(app.invites.received.map((invite) => invite.status)).toEqual(['PENDING', 'PENDING']);
    expect((await screen.findAllByText('رد دعوت ناموفق بود. دوباره تلاش کنید.')).length).toBeGreaterThan(0);
  });

  it('sends chat messages and rolls profile changes back on failure', async () => {
    await ready();
    await act(async () => {
      await app.handleSendMessage('c1', 'Hello');
    });
    expect(api.sendMessage).toHaveBeenCalledWith('c1', 'Hello', expect.any(String));

    const profile = vi.mocked(api.updateProfile);
    await act(async () => {
      await app.handleUpdateProfile({ bio: 'New bio' });
    });
    expect(profile).toHaveBeenCalledWith({ bio: 'New bio' });

    profile.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleUpdateProfile({ bio: 'Rejected' });
    });
    expect(app.currentUser.bio).toBe('Fika and poetry');

    profile.mockResolvedValueOnce({ success: true });
    await act(async () => {
      await app.handleUpdateProfile({ bio: 'Echoed' });
    });
    expect(app.currentUser.bio).toBe('Echoed');

    profile.mockResolvedValueOnce({ success: true, user: { ...member, bio: 'Saved' } });
    await act(async () => {
      await app.handleTogglePrivateMode(true);
    });
    expect(app.currentUser.isPrivateMode).toBe(true);
    profile.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleTogglePrivateMode(false);
    });
    expect(app.currentUser.isPrivateMode).toBe(true);

    profile.mockResolvedValueOnce({ success: true, user: { ...member, isHosting: true } });
    await act(async () => {
      await app.handleToggleHosting(true);
    });
    expect(app.currentUser.isHosting).toBe(true);
    profile.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleToggleHosting(false);
    });
    expect(app.currentUser.isHosting).toBe(true);

    profile.mockResolvedValueOnce({ success: true });
    await act(async () => {
      await app.handleTogglePrivateMode(false);
    });
    expect(app.currentUser.isPrivateMode).toBe(false);
    profile.mockResolvedValueOnce({ success: true });
    await act(async () => {
      await app.handleToggleHosting(false);
    });
    expect(app.currentUser.isHosting).toBe(false);
  });

  it('blocks and unblocks a user without hiding a rejected block', async () => {
    await ready();
    const block = vi.mocked(api.blockUser);
    expect(app.events.some((event) => event.hostId === 'u2')).toBe(true);
    await act(async () => {
      await app.handleBlockUser('u2', true);
    });
    expect(block).toHaveBeenCalledWith('u2');
    expect(app.nearbyUsers.some((user) => user.id === 'u2')).toBe(false);
    expect(app.events.some((event) => event.hostId === 'u2')).toBe(false);
    expect(app.conversations[0]).toMatchObject({ isBlocked: true, blockedByMe: true });

    await act(async () => {
      await app.handleBlockUser('u2', false);
    });
    expect(api.unblockUser).toHaveBeenCalledWith('u2');
    expect(app.conversations[0]).toMatchObject({ isBlocked: false, blockedByMe: false });

    block.mockResolvedValueOnce(false);
    await act(async () => {
      await app.handleBlockUser('u2', true);
    });
    expect(app.conversations[0]).toMatchObject({ isBlocked: false, blockedByMe: false });
  });

  it('marks one notification read only after the server confirms it', async () => {
    await ready();
    const mark = vi.mocked(api.markNotificationRead);

    expect(app.unreadNotificationsCount).toBe(1);
    mark.mockResolvedValueOnce(false);
    let saved = true;
    await act(async () => {
      saved = await app.markNotificationRead('n1');
    });
    expect(saved).toBe(false);
    expect(app.notifications[0].readAt).toBeNull();
    expect(app.unreadNotificationsCount).toBe(1);

    mark.mockResolvedValueOnce(true);
    await act(async () => {
      saved = await app.markNotificationRead('n1');
    });
    expect(saved).toBe(true);
    expect(app.notifications[0].readAt).toEqual(expect.any(String));
    expect(app.unreadNotificationsCount).toBe(0);

    // A read row, or an id that is no longer in the capped list, is a no-op.
    mark.mockClear();
    await act(async () => {
      await app.markNotificationRead('n1');
      await app.markNotificationRead('missing');
    });
    expect(mark).not.toHaveBeenCalled();
  });

  it('reports targets and updates notification read state', async () => {
    await ready();
    vi.mocked(api.report).mockResolvedValueOnce({ success: true });
    let reported = false;
    await act(async () => {
      reported = await app.handleReport({ targetType: 'EVENT', targetId: 'e1', reason: 'SPAM' });
    });
    expect(reported).toBe(true);
    expect(app.toasts.at(-1)).toMatchObject({ type: 'success' });
    vi.mocked(api.report).mockResolvedValueOnce({ success: false, message: 'No' });
    await act(async () => {
      reported = await app.handleReport({
        targetType: 'PROFILE',
        targetId: 'u2',
        reason: 'OTHER',
      });
    });
    expect(reported).toBe(false);
    expect(app.toasts.at(-1)).toMatchObject({ message: 'No', type: 'error' });

    const markRead = vi.mocked(api.markAllNotificationsRead);
    markRead.mockResolvedValueOnce(false);
    await act(async () => {
      await app.markAllNotificationsRead();
    });
    expect(app.unreadNotificationsCount).toBe(1);
    markRead.mockResolvedValueOnce(true);
    await act(async () => {
      await app.markAllNotificationsRead();
    });
    expect(app.unreadNotificationsCount).toBe(0);
  });
});
