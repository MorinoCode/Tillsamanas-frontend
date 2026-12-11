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
  invites: { received: InviteItem[]; sent: InviteItem[] };
  conversations: ChatConversation[];
  activeConvId: string | null;
  setActiveConvId: (id: string | null) => void;
  messagesMap: Record<string, ChatMessage[]>;
  /** Per-thread cursor for the older-history control. */
  messagePages: Record<string, ChatPageInfo>;
  pendingInvitesCount: number;
  unreadMessagesCount: number;
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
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
  handleAcceptInvite: (inviteId: string) => Promise<void>;
  handleDeclineInvite: (inviteId: string) => Promise<void>;
  handleSendMessage: (convId: string, text: string) => Promise<boolean>;
  handleLoadOlderMessages: (convId: string) => Promise<boolean>;
  handleUpdateProfile: (partial: Partial<User>) => Promise<void>;
  handleTogglePrivateMode: (enabled: boolean) => Promise<void>;
  handleToggleHosting: (enabled: boolean) => Promise<void>;
  handleAuthSuccess: (user: User, token: string, isNewUser?: boolean) => Promise<void>;
  handleLogout: () => Promise<boolean>;
  /** Reset the local session after the account was erased. */
  handleSessionEnded: () => void;
  handleBlockUser: (userId: string, blocked: boolean) => Promise<void>;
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
  markAllNotificationsRead: () => Promise<void>;
  /** Re-read the signed-in member after an out-of-band change (email verified). */
  refreshCurrentUser: () => Promise<User | null>;

  // Onboarding
  isOnboarding: boolean;
  completeOnboarding: () => void;

  // Modal openers
  openAuthModal: (mode?: 'login' | 'register') => void;
  openEventDetail: (event: EventItem) => void;
  /** Open the event behind a chat thread, even when it is not in the feed. */
  openEventById: (eventId: string) => void;
  openCreateEvent: () => void;
  openEditEvent: (event: EventItem) => void;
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
