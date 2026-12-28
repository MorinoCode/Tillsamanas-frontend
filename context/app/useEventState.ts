'use client';

import { useRef, useState } from 'react';
import type { EventItem } from '@/lib/types';

/** Feed, detail and editor state for the event domain. */
export function useEventState(initialEvents?: EventItem[]) {
  // Empty means "we have no events yet", never "here is a demo sample": a
  // visitor must not mistake invented gatherings for real ones.
  const [events, setEvents] = useState<EventItem[]>(initialEvents ?? []);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  /** Prefills the create dialog; the original event stays as it is. */
  const [copiedEvent, setCopiedEvent] = useState<EventItem | null>(null);
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  // A detail response may arrive after the member closed the modal or opened a
  // different event. Only the latest open request may update the modal.
  const eventOpenRequest = useRef(0);
  // Socket bursts can start several feed refreshes; only the newest response
  // may win, or an older one arriving late can put a hidden event back.
  const feedRefreshIdRef = useRef(0);

  const closeEventDetail = () => {
    eventOpenRequest.current += 1;
    setSelectedEvent(null);
  };

  /** Clear host data and return the feed token the guest reload must use. */
  const resetEventsForGuest = () => {
    const guestFeedRequest = ++feedRefreshIdRef.current;
    eventOpenRequest.current += 1;
    setEvents([]);
    setSelectedEvent(null);
    setEditingEvent(null);
    setCopiedEvent(null);
    setIsCreateEventOpen(false);
    return guestFeedRequest;
  };

  return {
    events,
    setEvents,
    selectedEvent,
    setSelectedEvent,
    editingEvent,
    setEditingEvent,
    copiedEvent,
    setCopiedEvent,
    isCreateEventOpen,
    setIsCreateEventOpen,
    eventOpenRequest,
    feedRefreshIdRef,
    closeEventDetail,
    resetEventsForGuest,
  };
}

export type EventState = ReturnType<typeof useEventState>;
