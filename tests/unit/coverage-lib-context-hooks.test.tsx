import React from 'react';
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { DICTIONARY } from '@/lib/i18n';
import { socketService } from '@/lib/socket';
import { useEventActions } from '@/context/app/useEventActions';
import { useProfileActions } from '@/context/app/useProfileActions';
import type { EventState } from '@/context/app/useEventState';
import type { EventChatMessageItem, EventItem, User } from '@/lib/types';
import { makeEvent, member, renderWithApp } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';
import { app, Probe, renderApp, resetAppContextTest } from './support/app-context';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeEventState(initialEvents: EventItem[], initialSelected: EventItem | null) {
  let events = initialEvents;
  let selected = initialSelected;
  const feedRefreshIdRef = { current: 0 };
  const setEvents: React.Dispatch<React.SetStateAction<EventItem[]>> = vi.fn((updater) => {
    events = typeof updater === 'function' ? updater(events) : updater;
  });
  const setSelectedEvent: React.Dispatch<React.SetStateAction<EventItem | null>> = vi.fn(
    (updater) => {
      selected = typeof updater === 'function' ? updater(selected) : updater;
    }
  );
  const state = {
    events,
    setEvents,
    selectedEvent: selected,
    setSelectedEvent,
    editingEvent: null,
    setEditingEvent: vi.fn(),
    copiedEvent: null,
    setCopiedEvent: vi.fn(),
    isCreateEventOpen: false,
    setIsCreateEventOpen: vi.fn(),
    feedRefreshIdRef,
  } as unknown as EventState;

  return {
    state,
    getEvents: () => events,
    getSelected: () => selected,
  };
}

describe('App context hooks and GlobalModals coverage', () => {
  beforeEach(() => {
    resetAppContextTest();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('useEventActions uncovered branches', () => {
    it('forwards swish and coordinate fields in handleUpdateEvent', async () => {
      const ev1 = makeEvent({ id: 'e1' });
      const { state } = makeEventState([ev1], ev1);
      const sessionEpochRef = { current: 1 };
      const addToast = vi.fn();

      const updated = makeEvent({
        id: 'e1',
        swishNumber: '0701234567',
        swishRecipient: 'Sara',
        latitude: 59.33,
        longitude: 18.07,
      });
      vi.spyOn(api, 'updateEvent').mockResolvedValueOnce({ success: true, event: updated });

      const { result } = renderHook(() =>
        useEventActions({
          eventState: state,
          isAuthenticated: true,
          currentUser: member,
          lang: 'en',
          t: DICTIONARY.en,
          addToast,
          toastText: (_fa, _sv, en) => en,
          requestSignIn: vi.fn(),
          sessionEpochRef,
        })
      );

      let ok = false;
      await act(async () => {
        ok = await result.current.handleUpdateEvent('e1', {
          swishNumber: '0701234567',
          swishRecipient: 'Sara',
          latitude: 59.33,
          longitude: 18.07,
        });
      });

      expect(ok).toBe(true);
      expect(api.updateEvent).toHaveBeenCalledWith(
        'e1',
        expect.objectContaining({
          swishNumber: '0701234567',
          swishRecipient: 'Sara',
          latitude: 59.33,
          longitude: 18.07,
        })
      );
    });

    it('covers handleRemoveAttendee epoch races, multi-event map, and fallback update when refresh returns null', async () => {
      const hostEvent = makeEvent({
        id: 'e1',
        isHost: true,
        isGoing: true,
        attendeeCount: 2,
        attendees: [
          {
            id: 'u2',
            name: 'Ali',
            age: 29,
            avatarUrl: '/a.png',
            isVerified: true,
            deleted: false,
            status: 'APPROVED',
          },
          {
            id: 'u3',
            name: 'Mina',
            age: 27,
            avatarUrl: '/m.png',
            isVerified: true,
            deleted: false,
            status: 'APPROVED',
          },
        ],
      });
      const secondEvent = makeEvent({ id: 'e2', title: 'Other event' });
      const holder = makeEventState([hostEvent, secondEvent], hostEvent);
      const sessionEpochRef = { current: 1 };
      const addToast = vi.fn();

      const removeSpy = vi.spyOn(api, 'removeAttendee');
      const detailSpy = vi.spyOn(api, 'getEventById');

      const { result } = renderHook(() =>
        useEventActions({
          eventState: holder.state,
          isAuthenticated: true,
          currentUser: member,
          lang: 'en',
          t: DICTIONARY.en,
          addToast,
          toastText: (_fa, _sv, en) => en,
          requestSignIn: vi.fn(),
          sessionEpochRef,
        })
      );

      // 1. Success with refreshed event while feed has multiple events (covers event.id !== eventId branch)
      removeSpy.mockResolvedValueOnce({ success: true });
      detailSpy.mockResolvedValueOnce({ ...hostEvent, attendeeCount: 1 });
      await act(async () => {
        expect(await result.current.handleRemoveAttendee('e1', 'u2', 'Full')).toBe(true);
      });
      expect(holder.getEvents().find((e) => e.id === 'e1')?.attendeeCount).toBe(1);
      expect(holder.getEvents().find((e) => e.id === 'e2')?.id).toBe('e2');

      // 2. Fallback when getEventById returns null, selectedEvent matches e1,
      // another attendee remains (attendee.id !== userId), and reason is omitted (reason ?? null)
      removeSpy.mockResolvedValueOnce({ success: true });
      detailSpy.mockResolvedValueOnce(null);
      await act(async () => {
        expect(await result.current.handleRemoveAttendee('e1', 'u2')).toBe(true);
      });
      expect(holder.getSelected()?.attendees?.find((a) => a.id === 'u2')).toMatchObject({
        status: 'REJECTED',
        decisionReason: null,
      });
      expect(holder.getSelected()?.attendees?.find((a) => a.id === 'u3')?.status).toBe('APPROVED');

      // 3. Fallback when getEventById returns null and selectedEvent is a different event (current?.id !== eventId)
      removeSpy.mockResolvedValueOnce({ success: true });
      detailSpy.mockResolvedValueOnce(null);
      await act(async () => {
        expect(await result.current.handleRemoveAttendee('e2', 'u2')).toBe(true);
      });
      expect(holder.getSelected()?.id).toBe('e1');

      // 4. Epoch changes while api.removeAttendee is in flight
      const removeDef = deferred<{ success: boolean }>();
      removeSpy.mockReturnValueOnce(removeDef.promise);
      const pendingRemove = result.current.handleRemoveAttendee('e1', 'u2');
      sessionEpochRef.current += 1;
      removeDef.resolve({ success: true });
      expect(await pendingRemove).toBe(false);

      // 5. Epoch changes while follow-up api.getEventById is in flight
      removeSpy.mockResolvedValueOnce({ success: true });
      const detailDef = deferred<EventItem | null>();
      detailSpy.mockReturnValueOnce(detailDef.promise);
      const pendingRefresh = result.current.handleRemoveAttendee('e1', 'u2');
      await Promise.resolve();
      sessionEpochRef.current += 1;
      detailDef.resolve(hostEvent);
      expect(await pendingRefresh).toBe(false);
    });

    it('covers handleDeleteEvent epoch change and keeping a different selectedEvent open', async () => {
      const ev1 = makeEvent({ id: 'e1', isHost: true });
      const ev2 = makeEvent({ id: 'e2', title: 'Keep open', isHost: true });
      const holder = makeEventState([ev1, ev2], ev2);
      const sessionEpochRef = { current: 1 };
      const addToast = vi.fn();
      const deleteSpy = vi.spyOn(api, 'deleteEventPermanently');

      const { result } = renderHook(() =>
        useEventActions({
          eventState: holder.state,
          isAuthenticated: true,
          currentUser: member,
          lang: 'en',
          t: DICTIONARY.en,
          addToast,
          toastText: (_fa, _sv, en) => en,
          requestSignIn: vi.fn(),
          sessionEpochRef,
        })
      );

      // Delete ev1 while ev2 is selected -> selectedEvent stays ev2 (current?.id !== eventId)
      deleteSpy.mockResolvedValueOnce({ success: true });
      await act(async () => {
        await result.current.handleDeleteEvent('e1');
      });
      expect(holder.getEvents().map((e) => e.id)).toEqual(['e2']);
      expect(holder.getSelected()?.id).toBe('e2');

      // Epoch changes while deleteEventPermanently is in flight
      const delDef = deferred<{ success: boolean }>();
      deleteSpy.mockReturnValueOnce(delDef.promise);
      const pendingDelete = result.current.handleDeleteEvent('e2');
      sessionEpochRef.current += 1;
      delDef.resolve({ success: true });
      await pendingDelete;
      expect(holder.getEvents().map((e) => e.id)).toEqual(['e2']);
    });
  });

  describe('useProfileActions handleOnboardingComplete uncovered branches', () => {
    it('covers acceptGuidelines epoch change, acceptGuidelines failure, and incomplete merged profile', async () => {
      const incompleteUser: User = {
        ...member,
        id: 'u-inc',
        name: 'A',
        age: null,
        city: '',
        interests: [],
      };
      const sessionEpochRef = { current: 1 };
      const addToast = vi.fn();
      const setCurrentUser = vi.fn();
      const completeOnboarding = vi.fn();
      const loadMemberData = vi.fn(async () => undefined);

      const acceptSpy = vi.spyOn(api, 'acceptGuidelines');
      const updateSpy = vi.spyOn(api, 'updateProfile');

      const { result } = renderHook(() =>
        useProfileActions({
          currentUser: incompleteUser,
          setCurrentUser,
          lang: 'en',
          t: DICTIONARY.en,
          addToast,
          toastText: (_fa, _sv, en) => en,
          refreshNearby: vi.fn(async () => undefined),
          startOnboarding: vi.fn(),
          completeOnboarding,
          loadMemberData,
          sessionEpochRef,
        })
      );

      // 1. acceptGuidelines fails -> shows error toast and returns early
      acceptSpy.mockResolvedValueOnce({ success: false, code: 'unavailable' });
      await act(async () => {
        await result.current.handleOnboardingComplete({
          city: 'Stockholm',
          interests: ['Fika'],
          bio: 'Hello',
          avatarUrl: '',
          acceptGuidelines: true,
        });
      });
      expect(addToast).toHaveBeenCalledWith(
        'Could not save community guidelines acceptance. Please try again.',
        'error'
      );
      expect(updateSpy).not.toHaveBeenCalled();

      // 2. updateProfile succeeds, name & age omitted, merged profile still incomplete -> returns without completing onboarding
      updateSpy.mockResolvedValueOnce({
        success: true,
        user: { ...incompleteUser, city: 'Stockholm', interests: ['Fika'] },
      });
      await act(async () => {
        await result.current.handleOnboardingComplete({
          city: 'Stockholm',
          interests: ['Fika'],
          bio: 'Hi',
          avatarUrl: '',
        });
      });
      expect(setCurrentUser).toHaveBeenCalled();
      expect(completeOnboarding).not.toHaveBeenCalled();
      expect(loadMemberData).not.toHaveBeenCalled();

      // 3. Epoch changes while acceptGuidelines is in flight -> aborts quietly
      const guideDef = deferred<
        | { success: true; user: User }
        | { success: false; code: 'expired' | 'outdated' | 'unavailable' }
      >();
      acceptSpy.mockReturnValueOnce(guideDef.promise);
      const pendingOnboard = result.current.handleOnboardingComplete({
        name: 'Sara',
        age: 29,
        city: 'Stockholm',
        interests: ['Fika'],
        bio: '',
        avatarUrl: '',
        acceptGuidelines: true,
      });
      sessionEpochRef.current += 1;
      guideDef.resolve({ success: true, user: member });
      await pendingOnboard;
      expect(updateSpy).toHaveBeenCalledTimes(1);

      // 4. Epoch changes while updateProfile is in flight -> aborts quietly
      const updateDef = deferred<{ success: boolean; user?: User }>();
      updateSpy.mockReturnValueOnce(updateDef.promise);
      const pendingUpdate = result.current.handleOnboardingComplete({
        name: 'Sara',
        age: 29,
        city: 'Stockholm',
        interests: ['Fika'],
        bio: '',
        avatarUrl: '',
      });
      sessionEpochRef.current += 1;
      updateDef.resolve({ success: true, user: member });
      await pendingUpdate;
      expect(completeOnboarding).not.toHaveBeenCalled();
    });
  });

  describe('GlobalModals onReportMessage callback', () => {
    it('opens the message report modal when reporting a message inside EventDetailModal', async () => {
      const ev = makeEvent({ id: 'e1', title: 'Fika chat', isGoing: true });
      stubMemberBoundary({ events: [ev] });
      vi.spyOn(socketService, 'joinEventChat').mockImplementation(() => undefined);
      vi.spyOn(socketService, 'leaveEventChat').mockImplementation(() => undefined);
      vi.spyOn(socketService, 'onEventChatMessage').mockImplementation(() => () => undefined);
      vi.spyOn(socketService, 'onEventChatChanged').mockImplementation(() => () => undefined);
      vi.spyOn(api, 'getEventChat').mockResolvedValue({
        eventId: 'e1',
        archived: false,
        muted: false,
        hasMore: false,
        nextCursor: null,
        messages: [
          {
            id: 'msg-99',
            eventId: 'e1',
            senderId: 'u2',
            senderName: 'Ali',
            senderAvatar: '/a.png',
            senderDeleted: false,
            text: 'Inappropriate message',
            createdAt: new Date().toISOString(),
          },
        ],
      });

      await renderApp('/en/events');
      await act(async () => {
        app.openEventDetail(ev);
      });
      await screen.findByRole('dialog', {}, { timeout: 4000 });

      // Expand event group chat and click Report on Ali's message
      const openChatBtn = await screen.findByRole('button', { name: 'Open chat' });
      await act(async () => {
        fireEvent.click(openChatBtn);
      });
      const reportBtn = await screen.findByRole('button', { name: /^Report message/i });
      await act(async () => {
        fireEvent.click(reportBtn);
      });

      // ReportModal opens targeting the message
      await waitFor(() => {
        expect(screen.getAllByRole('dialog').length).toBeGreaterThanOrEqual(2);
      });
    });
  });

  describe('useSessionBootstrap & useSessionActions incomplete-profile feed races', () => {
    it('handles rejected getEvents during incomplete-profile bootstrap', async () => {
      const incomplete: User = { ...member, city: '', interests: [] };
      stubMemberBoundary({ user: incomplete });
      vi.mocked(api.getEvents).mockRejectedValueOnce(new Error('feed failed'));

      await renderWithApp(<Probe />, { pathname: '/en/events' });
      await waitFor(() => expect(app.isAuthLoading).toBe(false));
      expect(app.isAuthenticated).toBe(true);
      expect(app.isOnboarding).toBe(true);
    });

    it('drops incomplete-profile bootstrap feed when unmounted before getEvents resolves', async () => {
      const incomplete: User = { ...member, city: '', interests: [] };
      stubMemberBoundary({ user: incomplete });
      const feedDef = deferred<EventItem[]>();
      vi.mocked(api.getEvents).mockReturnValueOnce(feedDef.promise);

      const view = await renderWithApp(<Probe />, { pathname: '/en/events' });
      await waitFor(() => expect(app.isOnboarding).toBe(true));
      view.unmount();
      feedDef.resolve([makeEvent({ id: 'late-boot' })]);
      await Promise.resolve();
    });

    it('drops guest bootstrap feed when a sign-in starts or component unmounts before guest getEvents resolves', async () => {
      stubGuestBoundary();
      const guestFeedDef = deferred<EventItem[]>();
      vi.mocked(api.getEvents).mockReturnValueOnce(guestFeedDef.promise);

      await renderWithApp(<Probe />, { pathname: '/en/events' });
      await act(async () => {
        await app.handleAuthSuccess(member, 'tok-win');
      });
      await act(async () => {
        guestFeedDef.resolve([makeEvent({ id: 'stale-guest-feed' })]);
      });
      await waitFor(() => expect(app.isAuthLoading).toBe(false));
      expect(app.isAuthenticated).toBe(true);

      // Also cover unmounted branch when guest getEvents resolves after unmount
      const unmountedFeedDef = deferred<EventItem[]>();
      vi.mocked(api.getEvents).mockReturnValueOnce(unmountedFeedDef.promise);
      const view2 = await renderWithApp(<Probe />, { pathname: '/en/events' });
      view2.unmount();
      unmountedFeedDef.resolve([makeEvent({ id: 'unmounted-guest-feed' })]);
      await Promise.resolve();
    });

    it('drops handleAuthSuccess onboarding feed when session epoch changes before getEvents resolves', async () => {
      stubGuestBoundary();
      await renderApp('/en/events');

      const feedDef = deferred<EventItem[]>();
      vi.mocked(api.getEvents).mockReturnValueOnce(feedDef.promise);
      const incomplete: User = { ...member, id: 'u-new', city: '', interests: [] };

      let signInPromise!: Promise<void>;
      await act(async () => {
        signInPromise = app.handleAuthSuccess(incomplete, 'tok-new', true);
      });
      await act(async () => {
        await app.handleLogout();
      });
      feedDef.resolve([makeEvent({ id: 'stale-onboard' })]);
      await act(async () => {
        await signInPromise;
      });
      expect(app.isAuthenticated).toBe(false);
    });
  });
});
