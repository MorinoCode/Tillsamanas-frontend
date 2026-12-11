import type {
  ChatConversation,
  EventItem,
  InviteItem,
  NotificationItem,
} from '@/lib/types';
import { api } from '@/lib/api';
import type { NearbyResult } from './useNearby';

interface MemberDataSink {
  isFeedCurrent: () => boolean;
  isActive?: () => boolean;
  /** False after a logout or a newer sign-in; no result may cross sessions. */
  isCurrent?: () => boolean;
  setEvents: (events: EventItem[]) => void;
  applyNearby: (nearby: NearbyResult | null) => void;
  setInvites: (invites: { received: InviteItem[]; sent: InviteItem[] }) => void;
  setNotifications: (notifications: NotificationItem[]) => void;
  setUnreadNotifications: (count: number) => void;
  openConversations: (conversations: ChatConversation[]) => Promise<void>;
}

/**
 * One loader for the five resources every signed-in session needs. Initial
 * hydration and a later sign-in must apply the same feed-token rule, or a slow
 * first response can overwrite a newer local change.
 */
export async function loadMemberSnapshot(sink: MemberDataSink): Promise<void> {
  // One failing endpoint must not discard the other four. The old Promise.all
  // left a member with no feed, invites or conversations because notifications
  // timed out.
  const [events, nearby, invites, conversations, notifications] = await Promise.allSettled([
    api.getEvents(),
    api.getNearbyUsers(),
    api.getInvites(),
    api.getConversations(),
    api.getNotifications(),
  ]);
  if (sink.isActive && !sink.isActive()) return;
  if (sink.isCurrent && !sink.isCurrent()) return;

  if (events.status === 'fulfilled' && events.value && sink.isFeedCurrent()) {
    sink.setEvents(events.value);
  }
  if (nearby.status === 'fulfilled') sink.applyNearby(nearby.value);
  if (invites.status === 'fulfilled' && invites.value) sink.setInvites(invites.value);
  if (notifications.status === 'fulfilled' && notifications.value) {
    sink.setNotifications(notifications.value.items);
    // The list is capped; the server count is the only correct badge value.
    sink.setUnreadNotifications(notifications.value.unreadCount);
  }
  if (conversations.status === 'fulfilled' && conversations.value) {
    await sink.openConversations(conversations.value);
  }
}
