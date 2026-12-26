'use client';

import * as React from 'react';
import { api } from '@/lib/api';
import { isPublicEventPage } from '@/lib/eventPages';
import { isSafeEventId } from '@/lib/routes';
import type { EventItem } from '@/lib/types';

/** Write or drop `?event=<id>` in place, without a navigation or history entry. */
function replaceEventParam(id: string | null): void {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('event', id);
  else url.searchParams.delete('event');
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

/**
 * Shareable modal URL for the events list.
 *
 * Opening a public event writes `?event=<id>` to the address, closing the modal
 * clears it again, and loading `/events?event=<id>` opens that event (from the
 * feed, or fetched once by id when it is not on the current list). Unsafe or
 * non-public values are dropped from the address instead of being requested or
 * opened, and a lookup that settles after the modal moved on, or after the page
 * unmounted, is ignored.
 */
export function useEventShareParam(
  events: EventItem[],
  selectedEvent: EventItem | null,
  openEventDetail: (event: EventItem) => void,
  getSessionEpoch?: () => number
): (event: EventItem) => void {
  const handledParam = React.useRef<string | null>(null);
  const modalWasOpen = React.useRef(false);
  const lookup = React.useRef(0);
  const mounted = React.useRef(true);

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const openFromList = React.useCallback(
    (event: EventItem) => {
      // Any pending `?event=` lookup is stale once the visitor opens a card.
      lookup.current += 1;
      openEventDetail(event);
      if (isPublicEventPage(event)) {
        handledParam.current = event.id;
        replaceEventParam(event.id);
      }
    },
    [openEventDetail]
  );

  React.useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('event');
    if (!param || handledParam.current === param) return;
    if (!isSafeEventId(param)) {
      replaceEventParam(null);
      return;
    }
    const known = events.find((item) => item.id === param);
    if (known) {
      if (!isPublicEventPage(known)) {
        replaceEventParam(null);
        return;
      }
      handledParam.current = param;
      openEventDetail(known);
      return;
    }
    handledParam.current = param;
    const ticket = ++lookup.current;
    const epoch = getSessionEpoch?.();
    void api.getEventById(param).then((fresh) => {
      if (!mounted.current || ticket !== lookup.current) return;
      if (getSessionEpoch && getSessionEpoch() !== epoch) return;
      if (!fresh || !isPublicEventPage(fresh)) {
        handledParam.current = null;
        if (new URLSearchParams(window.location.search).get('event') === param) {
          replaceEventParam(null);
        }
        return;
      }
      openEventDetail(fresh);
    });
  }, [events, openEventDetail, getSessionEpoch]);

  // Closing the modal drops the share parameter again. The ref remembers that
  // the modal really was open, so the mount pass (where `selectedEvent` is still
  // null while a shared link is being opened) never clears the address early.
  React.useEffect(() => {
    if (selectedEvent) {
      modalWasOpen.current = true;
      return;
    }
    if (!modalWasOpen.current) return;
    modalWasOpen.current = false;
    const openedId = handledParam.current;
    if (!openedId) return;
    const param = new URLSearchParams(window.location.search).get('event');
    if (param === openedId) replaceEventParam(null);
    handledParam.current = null;
  }, [selectedEvent]);

  return openFromList;
}
