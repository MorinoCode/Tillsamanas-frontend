'use client';

import type { EventItem } from '@/lib/types';
import { api } from '@/lib/api';
import { mergeSelectedEvent } from './helpers';
import type { EventState } from './useEventState';

interface UseEventOpenersOptions {
  eventState: EventState;
  isAuthenticated: boolean;
  addToast: (message: string, type?: 'success' | 'error') => void;
  toastText: (fa: string, sv: string, en: string) => string;
}

export function useEventOpeners({
  eventState,
  isAuthenticated,
  addToast,
  toastText,
}: UseEventOpenersOptions) {
  const { events, setSelectedEvent, eventOpenRequest } = eventState;

  const openEventDetail = (event: EventItem) => {
    eventOpenRequest.current += 1;
    setSelectedEvent(event);
    // The feed card does not carry host-only data. Fetch the detail so a host
    // sees the guest list and the edit/cancel controls, and a guest sees the
    // canonical cancelled state rather than a stale card.
    if (isAuthenticated) {
      void api.getEventById(event.id).then((fresh) => {
        if (fresh) setSelectedEvent((current) => mergeSelectedEvent(current, fresh));
      });
    }
  };

  const openEventById = (eventId: string) => {
    // A chat thread keeps only the event id and title. Open the cached card at
    // once when the feed has it, then refresh (or load) the full detail so the
    // event safety controls always have host data.
    const request = ++eventOpenRequest.current;
    const known = events.find((event) => event.id === eventId);
    if (known) setSelectedEvent(known);
    if (!isAuthenticated) return;
    void api.getEventById(eventId).then((fresh) => {
      if (request !== eventOpenRequest.current) return;
      if (!fresh) {
        addToast(
          toastText(
            'رویداد باز نشد. دوباره تلاش کنید.',
            'Evenemanget kunde inte öppnas. Försök igen.',
            'Could not open the event. Please try again.'
          ),
          'error'
        );
        return;
      }
      if (known) setSelectedEvent((current) => mergeSelectedEvent(current, fresh));
      else setSelectedEvent(fresh);
    });
  };

  return { openEventDetail, openEventById };
}
