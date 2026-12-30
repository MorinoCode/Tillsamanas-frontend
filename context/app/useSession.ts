'use client';

import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type {
  ChatConversation,
  ChatMessage,
  EventItem,
  InviteItem,
  NotificationItem,
  User,
} from '@/lib/types';
import type { DICTIONARY } from '@/lib/i18n';
import type { ReportTarget } from '@/components/app/modals/ReportModal';
import { api } from '@/lib/api';
import { GUEST_USER } from './constants';
import type { EventState } from './useEventState';
import type { NearbyResult } from './useNearby';
import type { ChatSession } from '@/lib/chatSession';
import { useSessionActions } from './useSessionActions';
import { useSessionBootstrap } from './useSessionBootstrap';
import { needsProfileCompletion } from '@/lib/profileCompleteness';

interface SessionModals {
  setSelectedUser: Dispatch<SetStateAction<User | null>>;
  setInviteToEventUser: Dispatch<SetStateAction<User | null>>;
  setSuggestPlanUser: Dispatch<SetStateAction<User | null>>;
  setReportTarget: Dispatch<SetStateAction<ReportTarget | null>>;
  setIsEditProfileOpen: Dispatch<SetStateAction<boolean>>;
}

interface SessionChat {
  chatSession: ChatSession;
  resetChat: () => void;
  openConversations: (conversations: ChatConversation[]) => Promise<void>;
  setMessagesMap: Dispatch<SetStateAction<Record<string, ChatMessage[]>>>;
  setConversationsError: (failed: boolean) => void;
}

interface SessionInvites {
  setInvites: Dispatch<SetStateAction<{ received: InviteItem[]; sent: InviteItem[] }>>;
  setInvitesError: (failed: boolean) => void;
  resetInvites: () => void;
}

interface SessionNearby {
  applyNearby: (nearby: NearbyResult | null) => void;
  setNearbyError: (failed: boolean) => void;
  resetNearby: () => void;
}

interface SessionNotifications {
  setNotifications: Dispatch<SetStateAction<NotificationItem[]>>;
  setUnreadCount: (count: number) => void;
  resetNotifications: () => void;
  refreshNotifications: () => Promise<void>;
}

interface UseSessionOptions {
  initialEvents?: EventItem[];
  t: (typeof DICTIONARY)['fa'];
  addToast: (message: string, type?: 'success' | 'error') => void;
  currentUserIdRef: MutableRefObject<string>;
  pathnameRef: MutableRefObject<string>;
  eventState: EventState;
  chat: SessionChat;
  invites: SessionInvites;
  nearby: SessionNearby;
  notifications: SessionNotifications;
  modals: SessionModals;
  sessionEpochRef: MutableRefObject<number>;
}

/**
 * One owner for session identity: hydration, sign-in, sign-out and onboarding.
 * Feature hooks only receive the resulting user and auth flag.
 */
export function useSession({
  initialEvents,
  t,
  addToast,
  currentUserIdRef,
  pathnameRef,
  eventState,
  chat,
  invites,
  nearby,
  notifications,
  modals,
  sessionEpochRef,
}: UseSessionOptions) {
  const [currentUser, setCurrentUser] = useState<User>(GUEST_USER);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [authTransportError, setAuthTransportError] = useState<string | null>(null);
  const [isOnboarding, setIsOnboarding] = useState(false);
  // Start from the live browser signal instead of a false default; the
  // subscription below keeps it current after the first successful request.
  const [isOnline, setIsOnline] = useState(api.isOnline);
  useEffect(() => api.onOnlineChange(setIsOnline), []);

  const startOnboarding = useCallback(() => {
    setIsOnboarding(true);
  }, []);

  const completeOnboarding = useCallback(() => {
    setIsOnboarding(false);
  }, []);

  const actions = useSessionActions({
    t,
    addToast,
    currentUserIdRef,
    pathnameRef,
    feedRefreshIdRef: eventState.feedRefreshIdRef,
    setCurrentUser,
    setIsAuthenticated,
    setIsOnboarding,
    setIsOnline,
    setEvents: eventState.setEvents,
    setInvites: invites.setInvites,
    setInvitesError: invites.setInvitesError,
    setConversationsError: chat.setConversationsError,
    setNotifications: notifications.setNotifications,
    setUnreadNotifications: notifications.setUnreadCount,
    setSelectedUser: modals.setSelectedUser,
    setInviteToEventUser: modals.setInviteToEventUser,
    setSuggestPlanUser: modals.setSuggestPlanUser,
    setReportTarget: modals.setReportTarget,
    setIsEditProfileOpen: modals.setIsEditProfileOpen,
    applyNearby: nearby.applyNearby,
    setNearbyError: nearby.setNearbyError,
    resetNearby: nearby.resetNearby,
    resetInvites: invites.resetInvites,
    resetNotifications: notifications.resetNotifications,
    resetChat: chat.resetChat,
    resetEventsForGuest: eventState.resetEventsForGuest,
    openConversations: chat.openConversations,
    sessionEpochRef,
  });

  useSessionBootstrap({
    initialEvents,
    setIsAuthLoading,
    setAuthTransportError,
    setCurrentUser,
    setIsAuthenticated,
    setIsOnboarding,
    setIsOnline,
    setEvents: eventState.setEvents,
    setInvites: invites.setInvites,
    setInvitesError: invites.setInvitesError,
    setSelectedEvent: eventState.setSelectedEvent,
    setMessagesMap: chat.setMessagesMap,
    setNotifications: notifications.setNotifications,
    setUnreadNotifications: notifications.setUnreadCount,
    applyNearby: nearby.applyNearby,
    setNearbyError: nearby.setNearbyError,
    resetNearby: nearby.resetNearby,
    resetInvites: invites.resetInvites,
    resetNotifications: notifications.resetNotifications,
    resetChat: chat.resetChat,
    currentUserIdRef,
    pathnameRef,
    feedRefreshIdRef: eventState.feedRefreshIdRef,
    eventOpenRequest: eventState.eventOpenRequest,
    chatSession: chat.chatSession,
    openConversations: chat.openConversations,
    setConversationsError: chat.setConversationsError,
    refreshNotifications: notifications.refreshNotifications,
    sessionEpochRef,
  });

  const refreshCurrentUser = useCallback(async () => {
    const epoch = sessionEpochRef.current;
    const fresh = await api.getMe();
    if (!fresh) return null;
    if (epoch !== sessionEpochRef.current) return null;
    setCurrentUser(fresh);
    setIsAuthenticated(true);
    setIsOnboarding(needsProfileCompletion(fresh));
    return fresh;
  }, [sessionEpochRef]);

  return {
    currentUser,
    setCurrentUser,
    isAuthenticated,
    isAuthLoading,
    authTransportError,
    isOnboarding,
    isOnline,
    refreshCurrentUser,
    completeOnboarding,
    startOnboarding,
    loadMemberData: () => actions.loadMemberData(),
    handleAuthSuccess: actions.handleAuthSuccess,
    handleLogout: actions.handleLogout,
    handleGuidelinesSignOut: actions.handleGuidelinesSignOut,
    handleLogoutAll: actions.handleLogoutAll,
    handleAcceptGuidelines: actions.handleAcceptGuidelines,
    handleSessionEnded: actions.handleSessionEnded,
    handleSessionSwitched: actions.handleSessionSwitched,
  };
}
