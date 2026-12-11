import type { EventItem } from '../types';
import type { WireEvent } from './wire';

/**
 * Turn a checked wire event into the card or detail shape the UI renders.
 * `isGoing` and `attendeeCount` are client-side counters: the feed never trusts
 * a guest flag, and a missing count falls back to the attendee list length.
 */
export function toEventCard(event: WireEvent, signedIn: boolean): EventItem {
  return {
    ...event,
    isGoing: signedIn ? event.isGoing === true : false,
    attendeeCount:
      typeof event.attendeeCount === 'number'
        ? event.attendeeCount
        : event.attendees?.length ?? 0,
  };
}

/** The detail response already carries the viewer's own flags. */
export function toEventDetail(event: WireEvent): EventItem {
  return {
    ...event,
    isGoing: event.isGoing === true,
    attendeeCount:
      typeof event.attendeeCount === 'number'
        ? event.attendeeCount
        : event.attendees?.length ?? 0,
  };
}
