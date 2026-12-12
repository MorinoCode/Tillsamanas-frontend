import type {
  ChatConversation,
  EventItem,
  InviteItem,
  NotificationItem,
} from '@/lib/types';

/**
 * A blocking consent dialog has no trigger to restore focus to at boot. Move
 * focus to the page heading after it closes; every signed-in page has one.
 */
export function focusMainHeading(): void {
  const heading = document.querySelector<HTMLElement>('main h1');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

/**
 * Apply an async detail refresh only while the same event is still open: a slow
 * `getEventById` must never resurrect the dialog after the member closed it or
 * moved to another event (which also left an invisible scrim over the feed).
 */
export function mergeSelectedEvent(
  previous: EventItem | null,
  fresh: EventItem
): EventItem | null {
  if (previous === null) return null;
  return previous.id === fresh.id ? fresh : previous;
}

/** The feed is ordered by start time, soonest first. */
export function sortEventsByStart(events: EventItem[]): EventItem[] {
  return [...events].sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
  );
}

export function countPendingInvites(invites: { received: InviteItem[] }): number {
  return invites.received.filter((invite) => invite.status === 'PENDING').length;
}

export function countUnreadMessages(conversations: ChatConversation[]): number {
  return conversations.reduce(
    (total, conversation) => total + (conversation.unreadCount || 0),
    0
  );
}

export function countUnreadNotifications(notifications: NotificationItem[]): number {
  return notifications.filter((item) => !item.readAt).length;
}
