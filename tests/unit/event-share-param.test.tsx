import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEventShareParam } from '@/components/app/pages/useEventShareParam';
import { api } from '@/lib/api';
import type { EventItem } from '@/lib/types';
import { makeEvent } from './support/harness';

const BASE = '/en/events';

function setUrl(search: string) {
  window.history.replaceState(null, '', `${BASE}${search}`);
}

function renderShareParam(events: EventItem[], selected: EventItem | null = null) {
  const openEventDetail = vi.fn();
  const hook = renderHook(
    ({ list, active }: { list: EventItem[]; active: EventItem | null }) =>
      useEventShareParam(list, active, openEventDetail),
    { initialProps: { list: events, active: selected } }
  );
  return { ...hook, openEventDetail };
}

afterEach(() => {
  window.history.replaceState(null, '', BASE);
});

describe('useEventShareParam', () => {
  it('writes, keeps and clears the event parameter when opening and closing from the list', () => {
    setUrl('?foo=bar#top');
    const publicEvent = makeEvent({ id: 'evt-1' });
    const demo = makeEvent({ id: 'demo-1', isDemo: true });
    const { result, rerender, openEventDetail } = renderShareParam([publicEvent, demo]);

    act(() => result.current(publicEvent));
    expect(openEventDetail).toHaveBeenCalledWith(publicEvent);
    expect(window.location.search).toBe('?foo=bar&event=evt-1');
    expect(window.location.hash).toBe('#top');

    // A new feed array with the same handled param must not re-open the modal.
    const nextFeed = [publicEvent, demo];
    rerender({ list: nextFeed, active: null });
    expect(openEventDetail).toHaveBeenCalledTimes(1);

    // A demo event is not public, so the share param stays as it was.
    act(() => result.current(demo));
    expect(openEventDetail).toHaveBeenCalledTimes(2);
    expect(window.location.search).toBe('?foo=bar&event=evt-1');

    rerender({ list: nextFeed, active: publicEvent });
    rerender({ list: nextFeed, active: null });
    expect(window.location.search).toBe('?foo=bar');
    expect(window.location.hash).toBe('#top');
  });

  it('opens a known public event from a shared link', () => {
    setUrl('?event=evt-1');
    const event = makeEvent({ id: 'evt-1' });
    const { rerender, openEventDetail } = renderShareParam([event]);

    expect(openEventDetail).toHaveBeenCalledWith(event);
    expect(window.location.search).toBe('?event=evt-1');

    // The same event in a fresh feed array is already handled and not reopened.
    rerender({ list: [event], active: null });
    expect(openEventDetail).toHaveBeenCalledTimes(1);
  });

  it('drops unsafe and non-public shared links without opening them', () => {
    setUrl('?event=../etc');
    const publicEvent = makeEvent({ id: 'evt-1' });
    const unsafe = renderShareParam([publicEvent]);
    expect(unsafe.openEventDetail).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
    unsafe.unmount();

    setUrl('?event=invite-1');
    const invite = makeEvent({ id: 'invite-1', joinPolicy: 'INVITE_ONLY' });
    const nonPublic = renderShareParam([invite]);
    expect(nonPublic.openEventDetail).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
    nonPublic.unmount();
  });

  it('fetches an unknown shared event once and opens it when it is public', async () => {
    const fresh = makeEvent({ id: 'evt-fresh', title: 'Fresh event' });
    const getEventById = vi.spyOn(api, 'getEventById').mockResolvedValue(fresh);
    setUrl('?event=evt-fresh');
    const { openEventDetail } = renderShareParam([]);

    await waitFor(() => expect(openEventDetail).toHaveBeenCalledWith(fresh));
    expect(getEventById).toHaveBeenCalledWith('evt-fresh');
    expect(window.location.search).toBe('?event=evt-fresh');
  });

  it('clears the address when a fetched event is missing or non-public', async () => {
    const getEventById = vi.spyOn(api, 'getEventById').mockResolvedValue(null);
    setUrl('?event=evt-missing');
    const missing = renderShareParam([]);
    await waitFor(() => expect(window.location.search).toBe(''));
    expect(missing.openEventDetail).not.toHaveBeenCalled();
    missing.unmount();

    getEventById.mockResolvedValue(makeEvent({ id: 'evt-demo', isDemo: true }));
    setUrl('?event=evt-demo');
    const nonPublic = renderShareParam([]);
    await waitFor(() => expect(window.location.search).toBe(''));
    expect(nonPublic.openEventDetail).not.toHaveBeenCalled();
    nonPublic.unmount();
  });

  it('leaves the address alone when a missing lookup settles after the param changed', async () => {
    let resolveLookup!: (value: EventItem | null) => void;
    vi.spyOn(api, 'getEventById').mockReturnValue(
      new Promise<EventItem | null>((resolve) => {
        resolveLookup = resolve;
      })
    );
    setUrl('?event=evt-missing');
    const { openEventDetail, unmount } = renderShareParam([]);

    window.history.replaceState(null, '', `${BASE}?other=1`);
    await act(async () => {
      resolveLookup(null);
    });
    expect(openEventDetail).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?other=1');
    unmount();
  });

  it('ignores a stale lookup after opening another event and a lookup after unmount', async () => {
    let resolveFirst!: (value: EventItem | null) => void;
    const fresh = makeEvent({ id: 'evt-unknown' });
    const getEventById = vi.spyOn(api, 'getEventById').mockReturnValueOnce(
      new Promise<EventItem | null>((resolve) => {
        resolveFirst = resolve;
      })
    );
    setUrl('?event=evt-unknown');
    const listed = makeEvent({ id: 'evt-listed' });
    const stale = renderShareParam([listed]);
    expect(getEventById).toHaveBeenCalledWith('evt-unknown');

    act(() => stale.result.current(listed));
    expect(stale.openEventDetail).toHaveBeenCalledWith(listed);
    expect(window.location.search).toBe('?event=evt-listed');
    await act(async () => {
      resolveFirst(fresh);
    });
    expect(stale.openEventDetail).toHaveBeenCalledTimes(1);
    stale.unmount();

    let resolveLate!: (value: EventItem | null) => void;
    getEventById.mockReturnValueOnce(
      new Promise<EventItem | null>((resolve) => {
        resolveLate = resolve;
      })
    );
    setUrl('?event=evt-late');
    const late = renderShareParam([]);
    late.unmount();
    await act(async () => {
      resolveLate(makeEvent({ id: 'evt-late' }));
    });
    expect(late.openEventDetail).not.toHaveBeenCalled();
  });

  it('keeps a different param on close and tolerates closing without an opened id', () => {
    setUrl('?event=evt-1');
    const event = makeEvent({ id: 'evt-1' });
    const list = [event];
    const view = renderShareParam(list);
    expect(view.openEventDetail).toHaveBeenCalledWith(event);

    view.rerender({ list, active: event });
    window.history.replaceState(null, '', `${BASE}?event=other`);
    view.rerender({ list, active: null });
    expect(window.location.search).toBe('?event=other');
    expect(view.openEventDetail).toHaveBeenCalledTimes(1);
    view.unmount();

    setUrl('');
    const external = [makeEvent({ id: 'evt-external' })];
    const closed = renderShareParam(external, external[0]);
    closed.rerender({ list: external, active: null });
    expect(closed.openEventDetail).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
    closed.unmount();
  });
});
