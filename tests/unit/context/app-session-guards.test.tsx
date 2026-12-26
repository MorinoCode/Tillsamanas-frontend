import { act, renderHook, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEventOpeners } from '@/context/app/useEventOpeners';
import { useEventActions } from '@/context/app/useEventActions';
import { useEventState } from '@/context/app/useEventState';
import { useNotifications } from '@/context/app/useNotifications';
import { useEventShareParam } from '@/components/app/pages/useEventShareParam';
import { api } from '@/lib/api';
import { DICTIONARY } from '@/lib/i18n';
import type { EventItem, NotificationItem } from '@/lib/types';
import { makeEvent, member } from '../support/harness';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('event opener session guards', () => {
  it('ignores a detail response after the session changed', async () => {
    const event = makeEvent({ id: 'e1' });
    const pending = deferred<EventItem | null>();
    vi.spyOn(api, 'getEventById').mockReturnValue(pending.promise);
    const addToast = vi.fn();
    const { result } = renderHook(() => {
      const eventState = useEventState([event]);
      const sessionEpochRef = useRef(0);
      const openers = useEventOpeners({
        eventState,
        isAuthenticated: true,
        addToast,
        toastText: (_fa, _sv, en) => en,
        sessionEpochRef,
      });
      return { eventState, sessionEpochRef, openers };
    });

    act(() => result.current.openers.openEventDetail(event));
    await act(async () => {
      result.current.sessionEpochRef.current += 1;
      pending.resolve({ ...event, privateVenue: 'Secret address' });
    });
    expect(result.current.eventState.selectedEvent?.privateVenue).toBeUndefined();
    expect(addToast).not.toHaveBeenCalled();
  });

  it('does not report a failure toast from a stale openEventById request', async () => {
    const event = makeEvent({ id: 'e1' });
    const pending = deferred<EventItem | null>();
    vi.spyOn(api, 'getEventById').mockReturnValue(pending.promise);
    const addToast = vi.fn();
    const { result } = renderHook(() => {
      const eventState = useEventState([event]);
      const sessionEpochRef = useRef(0);
      const openers = useEventOpeners({
        eventState,
        isAuthenticated: true,
        addToast,
        toastText: (_fa, _sv, en) => en,
        sessionEpochRef,
      });
      return { eventState, sessionEpochRef, openers };
    });

    act(() => result.current.openers.openEventById('e1'));
    await act(async () => {
      result.current.sessionEpochRef.current += 1;
      pending.resolve(null);
    });
    expect(addToast).not.toHaveBeenCalled();
    expect(result.current.eventState.selectedEvent?.id).toBe('e1');
  });
});

function renderEventActions(initialEvents: EventItem[]) {
  const addToast = vi.fn();
  const requestSignIn = vi.fn();
  const hook = renderHook(() => {
    const eventState = useEventState(initialEvents);
    const sessionEpochRef = useRef(0);
    const actions = useEventActions({
      eventState,
      isAuthenticated: true,
      currentUser: member,
      lang: 'en',
      t: DICTIONARY.en,
      addToast,
      toastText: (_fa, _sv, en) => en,
      requestSignIn,
      sessionEpochRef,
    });
    return { eventState, sessionEpochRef, actions };
  });
  return { ...hook, addToast, requestSignIn };
}

describe('event action session guards', () => {
  it('drops a stale RSVP result for an event outside the cached feed', async () => {
    const pending = deferred<{ success: boolean; isGoing: boolean }>();
    vi.spyOn(api, 'toggleRsvp').mockReturnValue(pending.promise as never);
    const { result, addToast } = renderEventActions([]);
    let call!: Promise<void>;
    act(() => {
      call = result.current.actions.handleToggleRsvp('missing');
    });
    await act(async () => {
      result.current.sessionEpochRef.current += 1;
      pending.resolve({ success: true, isGoing: true });
      await call;
    });
    expect(addToast).not.toHaveBeenCalled();
  });

  it('drops a stale approval RSVP result', async () => {
    const event = makeEvent({ id: 'e1', joinPolicy: 'APPROVAL' });
    const pending = deferred<{
      success: boolean;
      isGoing: boolean;
      status: 'PENDING' | null;
      attendeeCount: number;
    }>();
    vi.spyOn(api, 'toggleRsvp').mockReturnValue(pending.promise as never);
    const { result, addToast } = renderEventActions([event]);
    let call!: Promise<void>;
    act(() => {
      call = result.current.actions.handleToggleRsvp('e1');
    });
    await act(async () => {
      result.current.sessionEpochRef.current += 1;
      pending.resolve({ success: true, isGoing: false, status: 'PENDING', attendeeCount: 1 });
      await call;
    });
    expect(addToast).not.toHaveBeenCalled();
    expect(result.current.eventState.events[0]?.rsvpStatus).toBeUndefined();
  });

  it('drops a stale optimistic RSVP confirmation', async () => {
    const event = makeEvent({ id: 'e1' });
    const pending = deferred<{
      success: boolean;
      isGoing: boolean;
      status: 'APPROVED' | null;
      attendeeCount: number;
    }>();
    vi.spyOn(api, 'toggleRsvp').mockReturnValue(pending.promise as never);
    const { result, addToast } = renderEventActions([event]);
    let call!: Promise<void>;
    act(() => {
      call = result.current.actions.handleToggleRsvp('e1');
    });
    const before = addToast.mock.calls.length;
    await act(async () => {
      result.current.sessionEpochRef.current += 1;
      pending.resolve({ success: true, isGoing: true, status: 'APPROVED', attendeeCount: 5 });
      await call;
    });
    expect(addToast.mock.calls.length).toBe(before);
  });

  it('ignores a second RSVP request while the first is still in flight', async () => {
    const event = makeEvent({ id: 'e1' });
    const pending = deferred<{
      success: boolean;
      isGoing: boolean;
      status: 'APPROVED' | null;
      attendeeCount: number;
    }>();
    const toggle = vi.spyOn(api, 'toggleRsvp').mockReturnValue(pending.promise as never);
    const { result } = renderEventActions([event]);
    let first!: Promise<void>;
    let second!: Promise<void>;
    act(() => {
      first = result.current.actions.handleToggleRsvp('e1');
      second = result.current.actions.handleToggleRsvp('e1');
    });
    await act(async () => {
      pending.resolve({ success: true, isGoing: true, status: 'APPROVED', attendeeCount: 1 });
      await Promise.all([first, second]);
    });
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(result.current.eventState.events[0]?.isGoing).toBe(true);
  });

  it('drops a stale create, update and cancel response', async () => {
    const event = makeEvent({ id: 'e1' });
    const created = deferred<{ id: string }>();
    vi.spyOn(api, 'createEvent').mockReturnValue(created.promise as never);
    const updated = deferred<{ success: boolean; event: EventItem }>();
    vi.spyOn(api, 'updateEvent').mockReturnValue(updated.promise as never);
    const cancelled = deferred<{ success: boolean }>();
    vi.spyOn(api, 'cancelEvent').mockReturnValue(cancelled.promise as never);
    vi.spyOn(window, 'prompt').mockReturnValue('reason');
    const { result, addToast } = renderEventActions([event]);

    let createCall!: Promise<boolean>;
    act(() => {
      createCall = result.current.actions.handleCreateEvent({
        title: 'New',
        startsAt: '2099-01-01T10:00:00.000Z',
      });
    });
    let updateCall!: Promise<boolean>;
    let cancelCall!: Promise<void>;
    act(() => {
      result.current.sessionEpochRef.current += 1;
      updateCall = result.current.actions.handleUpdateEvent('e1', { title: 'Changed' });
      cancelCall = result.current.actions.handleCancelEvent('e1');
    });
    await act(async () => {
      result.current.sessionEpochRef.current += 1;
      created.resolve({ id: 'created-1' });
      updated.resolve({ success: true, event: { ...event, title: 'Changed' } });
      cancelled.resolve({ success: true });
      await Promise.all([
        expect(createCall).resolves.toBe(false),
        expect(updateCall).resolves.toBe(false),
        cancelCall,
      ]);
    });
    expect(addToast).not.toHaveBeenCalled();
    expect(result.current.eventState.events.find((item) => item.id === 'e1')?.title).toBe(
      'Poetry and fika'
    );
  });

  it('drops a stale attendee decision before and after the follow-up read', async () => {
    const event = makeEvent({ id: 'e1', attendees: [] });
    const decision = deferred<{ success: boolean }>();
    vi.spyOn(api, 'decideAttendee').mockReturnValue(decision.promise as never);
    const detail = deferred<EventItem | null>();
    vi.spyOn(api, 'getEventById').mockReturnValue(detail.promise);
    const { result, addToast } = renderEventActions([event]);

    let first!: Promise<boolean>;
    act(() => {
      first = result.current.actions.handleDecideAttendee('e1', 'u2', true);
    });
    const second = (async () => {
      // Resolve the first decision while stale: the detail read is never sent.
      return first;
    })();
    await act(async () => {
      result.current.sessionEpochRef.current += 1;
      decision.resolve({ success: true });
      await first;
    });
    await expect(second).resolves.toBe(false);
    expect(api.getEventById).not.toHaveBeenCalled();
    expect(addToast).not.toHaveBeenCalled();

    // A fresh decision starts the detail read; switching session before that
    // read resolves still drops the merge.
    vi.mocked(api.decideAttendee).mockResolvedValueOnce({ success: true });
    let secondCall!: Promise<boolean>;
    act(() => {
      secondCall = result.current.actions.handleDecideAttendee('e1', 'u2', true);
    });
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledTimes(1));
    await act(async () => {
      result.current.sessionEpochRef.current += 1;
      detail.resolve({ ...event, attendeeCount: 99 });
      await secondCall;
    });
    await expect(secondCall).resolves.toBe(false);
    expect(result.current.eventState.events[0]?.attendeeCount).not.toBe(99);
    expect(addToast).not.toHaveBeenCalled();
  });
});

describe('notification session guards', () => {
  const notification: NotificationItem = {
    id: 'n1',
    type: 'INVITE_RECEIVED',
    data: {},
    readAt: null,
    createdAt: '2026-12-24T10:00:00.000Z',
  };

  it('drops stale single and bulk mark-read completions', async () => {
    const single = deferred<boolean>();
    const bulk = deferred<boolean>();
    vi.spyOn(api, 'markNotificationRead').mockReturnValue(single.promise);
    vi.spyOn(api, 'markAllNotificationsRead').mockReturnValue(bulk.promise);
    const epochRef = { current: 0 };
    const { result } = renderHook(() => useNotifications(epochRef));
    act(() => result.current.setNotifications([notification]));

    let singleCall!: Promise<boolean>;
    act(() => {
      singleCall = result.current.markNotificationRead('n1');
    });
    await act(async () => {
      epochRef.current += 1;
      single.resolve(true);
      await expect(singleCall).resolves.toBe(false);
    });
    // No rollback is applied to the newer session's count.
    expect(result.current.unreadCount).toBe(0);

    act(() =>
      result.current.setNotifications([{ ...notification, id: 'n2', readAt: null }])
    );
    let bulkCall!: Promise<boolean>;
    act(() => {
      bulkCall = result.current.markAllNotificationsRead();
    });
    await act(async () => {
      epochRef.current += 1;
      bulk.resolve(true);
      await expect(bulkCall).resolves.toBe(false);
    });
    expect(result.current.notifications[0]?.readAt).toBeNull();
    expect(result.current.unreadCount).toBe(0);
  });
});

describe('shared event link session guard', () => {
  it('does not open a shared event fetched before the session changed', async () => {
    const pending = deferred<EventItem | null>();
    vi.spyOn(api, 'getEventById').mockReturnValue(pending.promise);
    window.history.replaceState(null, '', '/en/events?event=evt-late');
    let epoch = 1;
    const openEventDetail = vi.fn();
    const getSessionEpoch = () => epoch;
    const { result } = renderHook(() =>
      useEventShareParam([], null, openEventDetail, getSessionEpoch)
    );
    expect(api.getEventById).toHaveBeenCalledWith('evt-late');
    epoch = 2;
    await act(async () => {
      pending.resolve(makeEvent({ id: 'evt-late', privateVenue: 'Private place' }));
    });
    expect(openEventDetail).not.toHaveBeenCalled();
    expect(result.current).toBeTypeOf('function');
    window.history.replaceState(null, '', '/en/events');
  });
});
