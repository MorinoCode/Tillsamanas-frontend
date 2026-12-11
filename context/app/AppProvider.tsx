'use client';

import { useCallback, useEffect, useRef, type FC } from 'react';
import { usePathname } from 'next/navigation';
import { DICTIONARY } from '@/lib/i18n';
import { localeFromPathname } from '@/lib/routes';
import { api } from '@/lib/api';
import { activeThreadToReopen } from '@/lib/chatState';
import { Toast } from '@/components/ui/Toast';
import { OnboardingSteps } from '@/components/app/onboarding/OnboardingSteps';
import { AppContext } from './context';
import { GUEST_USER } from './constants';
import {
  countPendingInvites,
  countUnreadMessages,
  countUnreadNotifications,
} from './helpers';
import type { AppContextType, AppProviderProps } from './types';
import { useToasts } from './useToasts';
import { useInviteState } from './useInviteState';
import { useChatSession } from './useChatSession';
import { useNearby } from './useNearby';
import { useNotifications } from './useNotifications';
import { useProfileActions } from './useProfileActions';
import { useEventState } from './useEventState';
import { useEventActions } from './useEventActions';
import { useEventOpeners } from './useEventOpeners';
import { useAppOpeners } from './useAppOpeners';
import { useModalState } from './useModalState';
import { useInviteActions } from './useInviteActions';
import { useSafetyActions } from './useSafetyActions';
import { useSession } from './useSession';
import { AuthTransportBanner } from './AuthTransportBanner';
import { GlobalModals } from './GlobalModals';

/**
 * Composition root. It wires focused feature hooks together, keeps refs for
 * long-lived socket callbacks, and assembles the public context value.
 */
export const AppProvider: FC<AppProviderProps> = ({ children, initialEvents }) => {
  const pathname = usePathname();
  // The URL is the single source of truth for the language: `/events` is
  // Persian, `/sv/events` Swedish, `/en/events` English. Deriving it (instead of
  // holding separate state) means a reload, a shared link and a crawler all see
  // the same language, and the language switch is a real navigation.
  const lang = localeFromPathname(pathname);
  const t = DICTIONARY[lang];

  // Modal visibility that is not owned by the event domain.
  const modalState = useModalState();
  const { setters: modalSetters } = modalState;

  // Refs keep long-lived socket callbacks free of stale closures; they also let
  // the socket lifecycle stay mount-only instead of reconnecting on every
  // currentUser object change.
  const currentUserIdRef = useRef<string>(GUEST_USER.id);
  const pathnameRef = useRef<string>(pathname);
  const langRef = useRef(lang);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const { toasts, addToast, dismissToast } = useToasts();

  const toastText = useCallback(
    (fa: string, sv: string, en: string) =>
      lang === 'fa' ? fa : lang === 'sv' ? sv : en,
    [lang]
  );

  const eventState = useEventState(initialEvents);
  const inviteState = useInviteState();
  const chat = useChatSession({
    currentUserIdRef,
    pathnameRef,
    langRef,
    addToast,
    setInvites: inviteState.setInvites,
  });
  const nearby = useNearby();
  const notifications = useNotifications();

  const session = useSession({
    initialEvents,
    t,
    addToast,
    currentUserIdRef,
    eventState,
    chat: {
      chatSession: chat.chatSession,
      resetChat: chat.resetChat,
      openConversations: chat.openConversations,
      setMessagesMap: chat.setMessagesMap,
    },
    invites: {
      setInvites: inviteState.setInvites,
      resetInvites: inviteState.resetInvites,
    },
    nearby: {
      applyNearby: nearby.applyNearby,
      resetNearby: nearby.resetNearby,
    },
    notifications: {
      setNotifications: notifications.setNotifications,
      setUnreadCount: notifications.setUnreadCount,
      resetNotifications: notifications.resetNotifications,
      refreshNotifications: notifications.refreshNotifications,
    },
    modals: modalSetters,
  });

  const handleSessionEndedRef = useRef(session.handleSessionEnded);
  handleSessionEndedRef.current = session.handleSessionEnded;

  // One signal for both transports: a sibling cookie tab broadcasts, and a
  // sibling body-token tab removes the shared storage key. Reset this tab to
  // guest without a second logout request, or a stale host card keeps private
  // data visible.
  useEffect(() => {
    api.onSessionEnded(() => handleSessionEndedRef.current());
    return () => api.onSessionEnded(null);
  }, []);

  useEffect(() => {
    currentUserIdRef.current = session.currentUser.id;
  }, [session.currentUser.id]);

  const openers = useEventOpeners({
    eventState,
    isAuthenticated: session.isAuthenticated,
    addToast,
    toastText,
  });

  const events = useEventActions({
    eventState,
    isAuthenticated: session.isAuthenticated,
    currentUser: session.currentUser,
    lang,
    t,
    addToast,
    toastText,
    requestSignIn: modalState.requestSignIn,
  });

  const appOpeners = useAppOpeners({
    modalState,
    eventState,
    isAuthenticated: session.isAuthenticated,
    currentUser: session.currentUser,
    addToast,
    toastText,
  });

  const profile = useProfileActions({
    currentUser: session.currentUser,
    setCurrentUser: session.setCurrentUser,
    lang,
    t,
    addToast,
    toastText,
    refreshNearby: nearby.refreshNearby,
    completeOnboarding: session.completeOnboarding,
  });

  const invites = useInviteActions({
    invites: inviteState.invites,
    setInvites: inviteState.setInvites,
    currentUser: session.currentUser,
    nearbyUsers: nearby.nearbyUsers,
    knownUsers: [
      modalState.selectedUser,
      modalState.inviteToEventUser,
      modalState.suggestPlanUser,
    ].filter((user): user is NonNullable<typeof user> => Boolean(user)),
    events: eventState.events,
    setEvents: eventState.setEvents,
    lang,
    t,
    addToast,
    toastText,
    applyConversations: chat.applyConversations,
    selectConversation: chat.selectConversation,
  });

  const safety = useSafetyActions({
    lang,
    addToast,
    toastText,
    setEvents: eventState.setEvents,
    setNearbyUsers: nearby.setNearbyUsers,
    setInvites: inviteState.setInvites,
    setConversations: chat.setConversations,
    setSelectedUser: modalSetters.setSelectedUser,
    setSelectedEvent: eventState.setSelectedEvent,
    refreshNearby: nearby.refreshNearby,
  });

  // Re-entering the chat route is a read event for the thread that stayed
  // selected while another page was open: a message that arrived meanwhile
  // left its badge set even though the thread is visible again. Re-selecting
  // persists the server read marker (and no-ops when the thread is read).
  const previousPathnameRef = useRef(pathname);
  useEffect(() => {
    const previousPathname = previousPathnameRef.current;
    previousPathnameRef.current = pathname;
    const reopenId = activeThreadToReopen(previousPathname, pathname, chat.activeConvId);
    if (reopenId) void chat.selectConversation(reopenId);
  }, [pathname, chat.activeConvId, chat.selectConversation]);

  const handleSendMessage = async (conversationId: string, text: string) => {
    return chat.chatSession.handleSendMessage(conversationId, text);
  };

  const pendingInvitesCount = session.isAuthenticated
    ? countPendingInvites(inviteState.invites)
    : 0;
  const unreadMessagesCount = session.isAuthenticated
    ? countUnreadMessages(chat.conversations)
    : 0;
  const unreadNotificationsCount = session.isAuthenticated
    ? Math.max(notifications.unreadCount, countUnreadNotifications(notifications.notifications))
    : 0;

  const value: AppContextType = {
    lang,
    t,
    currentUser: session.currentUser,
    isAuthenticated: session.isAuthenticated,
    isAuthLoading: session.isAuthLoading,
    authTransportError: session.authTransportError,
    isOnline: session.isOnline,
    events: eventState.events,
    nearbyUsers: nearby.nearbyUsers,
    locationUnknown: nearby.locationUnknown,
    invites: inviteState.invites,
    conversations: chat.conversations,
    activeConvId: chat.activeConvId,
    // Selecting a thread joins its room, clears its badge and loads history.
    setActiveConvId: chat.selectConversation,
    messagesMap: chat.messagesMap,
    messagePages: chat.messagePages,
    pendingInvitesCount,
    unreadMessagesCount,
    notifications: notifications.notifications,
    unreadNotificationsCount,
    toasts,
    addToast,
    handleToggleRsvp: events.handleToggleRsvp,
    handleCreateEvent: events.handleCreateEvent,
    handleUpdateEvent: events.handleUpdateEvent,
    handleCancelEvent: events.handleCancelEvent,
    editingEvent: eventState.editingEvent,
    handleSendEventInvite: invites.handleSendEventInvite,
    handleSendPlanInvite: invites.handleSendPlanInvite,
    handleAcceptInvite: invites.handleAcceptInvite,
    handleDeclineInvite: invites.handleDeclineInvite,
    handleSendMessage,
    handleLoadOlderMessages: chat.loadOlderMessages,
    handleUpdateProfile: profile.handleUpdateProfile,
    handleTogglePrivateMode: profile.handleTogglePrivateMode,
    handleToggleHosting: profile.handleToggleHosting,
    handleAuthSuccess: session.handleAuthSuccess,
    handleLogout: session.handleLogout,
    handleSessionEnded: session.handleSessionEnded,
    handleBlockUser: safety.handleBlockUser,
    handleReport: safety.handleReport,
    markAllNotificationsRead: notifications.markAllNotificationsRead,
    refreshCurrentUser: session.refreshCurrentUser,
    isOnboarding: session.isOnboarding,
    completeOnboarding: session.completeOnboarding,
    openAuthModal: modalState.openAuthModal,
    openEventDetail: openers.openEventDetail,
    openEventById: openers.openEventById,
    openCreateEvent: appOpeners.openCreateEvent,
    openEditEvent: appOpeners.openEditEvent,
    openReport: modalState.openReport,
    openUserProfile: appOpeners.openUserProfile,
    openInviteToEvent: appOpeners.openInviteToEvent,
    openSuggestPlan: appOpeners.openSuggestPlan,
    openEditProfile: appOpeners.openEditProfile,
  };

  return (
    <AppContext.Provider value={value}>
      <Toast toasts={toasts} onDismiss={dismissToast} />

      {session.authTransportError && (
        <AuthTransportBanner message={session.authTransportError} lang={lang} />
      )}

      {children}

      <GlobalModals
        selectedEvent={eventState.selectedEvent}
        editingEvent={eventState.editingEvent}
        isCreateEventOpen={eventState.isCreateEventOpen}
        selectedUser={modalState.selectedUser}
        inviteToEventUser={modalState.inviteToEventUser}
        suggestPlanUser={modalState.suggestPlanUser}
        isEditProfileOpen={modalState.isEditProfileOpen}
        isAuthModalOpen={modalState.isAuthModalOpen}
        authModalMode={modalState.authModalMode}
        reportTarget={modalState.reportTarget}
        onDecideAttendee={events.handleDecideAttendee}
        onCloseEvent={eventState.closeEventDetail}
        onEditEvent={appOpeners.openEditEvent}
        onCloseCreate={() => {
          eventState.setIsCreateEventOpen(false);
          eventState.setEditingEvent(null);
        }}
        onCloseUser={modalState.closeUserProfile}
        onCloseInvite={modalState.closeInviteToEvent}
        onCloseSuggest={modalState.closeSuggestPlan}
        onCloseEditProfile={modalState.closeEditProfile}
        onCloseAuth={modalState.closeAuthModal}
        onCloseReport={modalState.closeReport}
      />

      {session.isOnboarding && (
        <div className="fixed inset-0 z-[70] overflow-y-auto bg-paper">
          <div className="flex min-h-full items-center justify-center px-4 py-12">
            <OnboardingSteps lang={lang} onComplete={profile.handleOnboardingComplete} />
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
};
