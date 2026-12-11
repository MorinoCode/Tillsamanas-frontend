import type { EventItem } from './types';

/**
 * The invite endpoint accepts a gathering only when the sender hosts it or is
 * an approved guest, and only before it starts. The picker used to list every
 * cached card, so most choices ended in a rejected request.
 */
export function isInvitableEvent(
  event: Pick<EventItem, 'startsAt' | 'cancelledAt' | 'hostId' | 'isGoing'>,
  currentUserId: string,
  now: number = Date.now()
): boolean {
  if (event.cancelledAt || !event.startsAt) return false;
  const startsAt = new Date(event.startsAt).getTime();
  if (!Number.isFinite(startsAt) || startsAt <= now) return false;
  return Boolean(event.hostId && event.hostId === currentUserId) || event.isGoing === true;
}

/** Keep the feed order; this is only a candidate filter, not a new ranking. */
export function selectInvitableEvents(
  events: readonly EventItem[],
  currentUserId: string,
  now: number = Date.now()
): EventItem[] {
  return events.filter((event) => isInvitableEvent(event, currentUserId, now));
}
