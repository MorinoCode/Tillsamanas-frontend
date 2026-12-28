import { vi } from 'vitest';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import type { ChatConversation, EventItem, InviteItem, MemberPreview, NotificationItem, User } from '@/lib/types';
import { member } from './harness';

export interface BoundaryOptions {
  auth?: 'guest' | 'member';
  user?: User;
  events?: EventItem[];
  nearbyUsers?: User[];
  locationUnknown?: boolean;
  memberPreviews?: MemberPreview[] | null;
  invites?: { received: InviteItem[]; sent: InviteItem[] };
  conversations?: ChatConversation[];
  notifications?: NotificationItem[];
  socketHandlers?: {
    receive?: (handler: Parameters<typeof socketService.onReceiveMessage>[0]) => void;
    notification?: (handler: Parameters<typeof socketService.onNewNotification>[0]) => void;
    hidden?: (handler: Parameters<typeof socketService.onMessageHidden>[0]) => void;
    restored?: (handler: Parameters<typeof socketService.onMessageRestored>[0]) => void;
    token?: (listener: Parameters<typeof api.onTokenChange>[0]) => void;
  };
  /** Set false when the test must exercise the real logout method. */
  mockLogout?: boolean;
  /** Clear the singleton transport so the next logout really probes again. */
  resetTransport?: boolean;
}

/**
 * The browser boundary every rendered view depends on: API service and socket
 * service. Spies keep the real modules (and their types/contracts) in place.
 */
export function stubAppBoundary(options: BoundaryOptions = {}) {
  const {
    auth = 'guest',
    user = member,
    events = [],
    nearbyUsers = [],
    locationUnknown = false,
    memberPreviews = [],
    invites = { received: [], sent: [] },
    conversations = [],
    notifications = [],
    socketHandlers = {},
    mockLogout = true,
    resetTransport = false,
  } = options;

  if (resetTransport) {
    // The API singleton is shared by every test in a file. Reset only the
    // resolved transport; credentials are set by the test after this point.
    const runtime = api as unknown as {
      transport: null;
      transportPromise: null;
      transportError: null;
      transportSetupApplied: boolean;
      token: null;
      refreshToken: null;
    };
    runtime.transport = null;
    runtime.transportPromise = null;
    runtime.transportError = null;
    runtime.transportSetupApplied = false;
    runtime.token = null;
    runtime.refreshToken = null;
  }

  vi.spyOn(api, 'initAuth').mockResolvedValue(
    auth === 'member' ? { token: 'token', user } : null
  );
  vi.spyOn(api, 'getEvents').mockResolvedValue(events);
  vi.spyOn(api, 'getEventsPage').mockResolvedValue({ data: events, nextCursor: null });
  vi.spyOn(api, 'getEventById').mockImplementation(async (id) => {
    return events.find((event) => event.id === id) ?? null;
  });
  vi.spyOn(api, 'getNearbyUsers').mockResolvedValue({ users: nearbyUsers, locationUnknown });
  vi.spyOn(api, 'getMemberPreviews').mockResolvedValue(memberPreviews);
  vi.spyOn(api, 'getInvites').mockResolvedValue(invites);
  vi.spyOn(api, 'getConversations').mockResolvedValue(conversations);
  vi.spyOn(api, 'getMessagePage').mockResolvedValue({
    messages: [],
    hasMore: false,
    nextCursor: null,
  });
  vi.spyOn(api, 'getNotifications').mockResolvedValue({
    items: notifications,
    unreadCount: notifications.filter((item) => !item.readAt).length,
  });
  vi.spyOn(api, 'markNotificationRead').mockResolvedValue(true);
  vi.spyOn(api, 'markAllNotificationsRead').mockResolvedValue(true);
  vi.spyOn(api, 'toggleRsvp').mockResolvedValue({
    success: true,
    isGoing: true,
    attendeeCount: 4,
    status: 'APPROVED',
  });
  vi.spyOn(api, 'createEvent').mockResolvedValue({ id: 'created-1' });
  vi.spyOn(api, 'updateEvent').mockResolvedValue({
    success: true,
    event: events[0] ?? null,
  });
  vi.spyOn(api, 'cancelEvent').mockResolvedValue({ success: true });
  vi.spyOn(api, 'decideAttendee').mockResolvedValue({ success: true });
  vi.spyOn(api, 'blockUser').mockResolvedValue(true);
  vi.spyOn(api, 'unblockUser').mockResolvedValue(true);
  vi.spyOn(api, 'report').mockResolvedValue({ success: true });
  vi.spyOn(api, 'sendInvite').mockResolvedValue({ success: true });
  vi.spyOn(api, 'acceptInvite').mockResolvedValue({ success: true, conversationId: conversations[0]?.id });
  vi.spyOn(api, 'declineInvite').mockResolvedValue(true);
  vi.spyOn(api, 'sendMessage').mockResolvedValue({
    id: 'm1',
    conversationId: conversations[0]?.id ?? 'c1',
    senderId: user.id,
    text: 'Hello',
    time: '12:00',
    isFromMe: true,
  });
  vi.spyOn(api, 'updateProfile').mockResolvedValue({ success: true, user });
  if (mockLogout) {
    vi.spyOn(api, 'logout').mockResolvedValue(true);
  } else if (vi.isMockFunction(api.logout)) {
    vi.mocked(api.logout).mockRestore();
  }
  vi.spyOn(api, 'onTokenChange').mockImplementation((listener) => {
    socketHandlers.token?.(listener);
  });

  vi.spyOn(socketService, 'connect').mockImplementation(() => undefined as never);
  vi.spyOn(socketService, 'disconnect').mockImplementation(() => undefined);
  vi.spyOn(socketService, 'joinConversation').mockImplementation(() => undefined);
  vi.spyOn(socketService, 'onReceiveMessage').mockImplementation((handler) => {
    socketHandlers.receive?.(handler);
    return () => undefined;
  });
  vi.spyOn(socketService, 'onNewNotification').mockImplementation((handler) => {
    socketHandlers.notification?.(handler);
    return () => undefined;
  });
  vi.spyOn(socketService, 'onMessageHidden').mockImplementation((handler) => {
    socketHandlers.hidden?.(handler);
    return () => undefined;
  });
  vi.spyOn(socketService, 'onMessageRestored').mockImplementation((handler) => {
    socketHandlers.restored?.(handler);
    return () => undefined;
  });

  return { user, events, nearbyUsers, invites, conversations, notifications };
}

/** Test-only view of the singleton's in-memory refresh token; only access is public. */
export function getInMemoryRefreshToken(): string | null {
  return (api as unknown as { refreshToken: string | null }).refreshToken;
}

export function stubGuestBoundary(options: Omit<BoundaryOptions, 'auth'> = {}) {
  return stubAppBoundary({ ...options, auth: 'guest' });
}

export function stubMemberBoundary(options: Omit<BoundaryOptions, 'auth'> = {}) {
  return stubAppBoundary({ ...options, auth: 'member' });
}
