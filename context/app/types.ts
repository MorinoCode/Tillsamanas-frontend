import type { ReactNode } from 'react';
import type {
  ChatConversation,
  ChatMessage,
  EventItem,
  InviteItem,
  InvitePlan,
  NotificationItem,
  User,
} from '@/lib/types';
import type { ChatPageInfo } from '@/lib/chatSession';
import type { DICTIONARY, Language } from '@/lib/i18n';
import type { ToastItem } from '@/components/ui/Toast';
import type { ReportTarget } from '@/components/app/modals/ReportModal';
import type { LogoutAllResult } from '@/lib/api-client/auth';
import type { NearbyFilters } from './useNearby';

/** The public surface every consumer of `useApp()` sees. */
export interface AppContextType {
  lang: Language;
  t: (typeof DICTIONARY)['fa'];
  currentUser: User;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  /** Set when the API/web refresh-transport pair is not deployable. */
  authTransportError: string | null;
  isOnline: boolean;
  events: EventItem[];
  nearbyUsers: User[];
  /** The viewer has no controlled city yet; never fake a distance. */
  locationUnknown: boolean;
  /** The last nearby request failed; do not show it as an empty result. */
  nearbyError: boolean;
  nearbyLoading: boolean;
  nearbyLoadingMore: boolean;
  nearbyHasMore: boolean;
  nearbyFilters: NearbyFilters;
  invites: { received: InviteItem[]; sent: InviteItem[] };
  /** The last invite request failed; do not show it as an empty inbox. */
  invitesError: boolean;
  conversations: ChatConversation[];
  /** The last conversation request failed; do not show it as an empty list. */
  conversationsError: boolean;
  activeConvId: string | null;
  setActiveConvId: (id: string | null) => void;
  messagesMap: Record<string, ChatMessage[]>;
  /** Per-thread cursor for the older-history control. */
  messagePages: Record<string, ChatPageInfo>;
  pendingInvitesCount: number;
  unreadMessagesCount: number;
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  notificationsPanelOpen: boolean;
  notificationsError: boolean;
  setNotificationsPanelOpen: (open: boolean) => void;
  setNotificationsError: (failed: boolean) => void;
  toasts: ToastItem[];
  addToast: (msg: string, type?: 'success' | 'error') => void;

  // Actions
  handleToggleRsvp: (eventId: string) => Promise<void>;
  handleCreateEvent: (data: Partial<EventItem>) => Promise<boolean>;
  handleUpdateEvent: (eventId: string, data: Partial<EventItem>) => Promise<boolean>;
  handleCancelEvent: (eventId: string) => Promise<void>;
  editingEvent: EventItem | null;
  handleSendEventInvite: (userId: string, eventId: string) => Promise<void>;
  handleSendPlanInvite: (userId: string, plan: InvitePlan) => Promise<void>;
  handleAcceptInvite: (inviteId: string) => Promise<boolean>;
  handleDeclineInvite: (inviteId: string) => Promise<boolean>;
  handleSendMessage: (convId: string, text: string) => Promise<boolean>;
  handleLoadOlderMessages: (convId: string) => Promise<boolean>;
  /** Re-read the member lists after a failed or stale initial load. */
  refreshNearby: () => Promise<void>;
  /** Lazy-load nearby members when entering /nearby (serves fresh client cache for 60s). */
  ensureNearbyLoaded: () => Promise<void>;
  /** Append the next cursor page of nearby members. */
  loadMoreNearby: () => Promise<void>;
  /** Update radius/city/goingOnly filters and reload page 1. */
  setNearbyFilters: (patch: Partial<NearbyFilters>) => void;
  /** Re-issue the current route's request after a connectivity recovery. */
  refreshCurrentView: () => Promise<void>;
  refreshInvites: () => Promise<void>;
  refreshConversations: () => Promise<void>;
  handleUpdateProfile: (partial: Partial<User>) => Promise<void>;
  handleTogglePrivateMode: (enabled: boolean) => Promise<void>;
  handleToggleHosting: (enabled: boolean) => Promise<void>;
  handleAuthSuccess: (user: User, token: string, isNewUser?: boolean) => Promise<void>;
  handleLogout: () => Promise<boolean>;
  /** Sign out from the blocking consent dialog, which owns the failure copy. */
  handleGuidelinesSignOut: () => Promise<boolean>;
  /** Revoke every session, including this device, after server confirmation. */
  handleLogoutAll: () => Promise<LogoutAllResult>;
  /** Record the current guidelines version and replace the stale member. */
  handleAcceptGuidelines: (
    version: string
  ) => Promise<'success' | 'expired' | 'outdated' | 'failed'>;
  /** Reset the local session after the account was erased. */
  handleSessionEnded: () => void;
  /** Monotonic session boundary, used to drop responses from a previous session. */
  getSessionEpoch?: () => number;
  handleBlockUser: (userId: string, blocked: boolean) => Promise<boolean>;
  handleReport: (input: {
    targetType: 'PROFILE' | 'MESSAGE' | 'EVENT';
    targetId: string;
    reason:
      | 'HARASSMENT'
      | 'SPAM'
      | 'FAKE_PROFILE'
      | 'INAPPROPRIATE_CONTENT'
      | 'SAFETY_RISK'
      | 'OTHER';
    details?: string;
  }) => Promise<boolean>;
  /** Mark one notification read; true means the server confirmed it. */
  markNotificationRead: (id: string) => Promise<boolean>;
  /** Mark every unread notification read; true means the server confirmed it. */
  markAllNotificationsRead: () => Promise<boolean>;
  /** Re-read the signed-in member after an out-of-band change (email verified). */
  refreshCurrentUser: () => Promise<User | null>;

  // Onboarding
  isOnboarding: boolean;
  completeOnboarding: () => void;

  // Modal openers
  openAuthModal: (mode?: 'login' | 'register') => void;
  /** The event currently shown in the detail modal, if any. */
  selectedEvent: EventItem | null;
  openEventDetail: (event: EventItem) => void;
  /** Open the event behind a chat thread, even when it is not in the feed. */
  openEventById: (eventId: string) => void;
  openCreateEvent: () => void;
  /** The create or edit form is open. */
  isCreateEventOpen: boolean;
  openEditEvent: (event: EventItem) => void;
  openCopyEvent: (event: EventItem) => void;
  openReport: (target: ReportTarget) => void;
  openUserProfile: (user: User) => void;
  openInviteToEvent: (user: User) => void;
  openSuggestPlan: (user: User) => void;
  openEditProfile: () => void;
}

export interface AppProviderProps {
  children: ReactNode;
  /**
   * Events prerendered on the server (ISR). They are the first paint; the client
   * still fetches the live feed and falls back to this snapshot when the request
   * fails.
   */
  initialEvents?: EventItem[];
}
