'use client';

import { useCallback, useEffect, useRef, type FC } from 'react';
import { usePathname } from 'next/navigation';
import { DICTIONARY } from '@/lib/i18n';
import { localeFromPathname } from '@/lib/routes';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import { activeThreadToReopen } from '@/lib/chatState';
import { Toast } from '@/components/ui/Toast';
import { OnboardingSteps } from '@/components/app/onboarding/OnboardingSteps';
import { AppContext } from './context';
import { GUEST_USER } from './constants';
import {
  countPendingInvites,
  countUnreadMessages,
  countUnreadNotifications,
  focusMainHeading,
  mergeSelectedEvent,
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
import { ConnectionNotice } from '@/components/app/ConnectionNotice';
import { GuidelinesUpdateModal } from '@/components/legal/GuidelinesUpdateModal';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';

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
  // Incremented on every sign-in and sign-out. A late response from the
  // previous session must not write into the next one.
  const sessionEpochRef = useRef(0);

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
    setInvitesError: inviteState.setInvitesError,
    sessionEpochRef,
  });
  const nearby = useNearby(sessionEpochRef);
  const notifications = useNotifications(sessionEpochRef);

  const session = useSession({
    initialEvents,
    t,
    addToast,
    currentUserIdRef,
    pathnameRef,
    eventState,
    chat: {
      chatSession: chat.chatSession,
      resetChat: chat.resetChat,
      openConversations: chat.openConversations,
      setMessagesMap: chat.setMessagesMap,
      setConversationsError: chat.setConversationsError,
    },
    invites: {
      setInvites: inviteState.setInvites,
      setInvitesError: inviteState.setInvitesError,
      resetInvites: inviteState.resetInvites,
    },
    nearby: {
      applyNearby: nearby.applyNearby,
      setNearbyError: nearby.setNearbyError,
      resetNearby: nearby.resetNearby,
    },
    notifications: {
      setNotifications: notifications.setNotifications,
      setUnreadCount: notifications.setUnreadCount,
      resetNotifications: notifications.resetNotifications,
      refreshNotifications: notifications.refreshNotifications,
    },
    modals: modalSetters,
    sessionEpochRef,
  });

  const handleSessionEndedRef = useRef(session.handleSessionEnded);
  handleSessionEndedRef.current = session.handleSessionEnded;
  const handleSessionSwitchedRef = useRef(session.handleSessionSwitched);
  handleSessionSwitchedRef.current = session.handleSessionSwitched;

  // One signal for both transports: a sibling cookie tab broadcasts, and a
  // sibling body-token tab removes the shared storage key. Reset this tab to
  // guest without a second logout request, or a stale host card keeps private
  // data visible. A cookie account switch then re-bootstraps from the shared
  // cookie so the tab shows the new member instead of staying a guest.
  useEffect(() => {
    api.onSessionEnded(() => handleSessionEndedRef.current());
    api.onSessionSwitch(() => {
      void handleSessionSwitchedRef.current();
    });
    return () => {
      api.onSessionEnded(null);
      api.onSessionSwitch(null);
    };
  }, []);

  // The server closed this tab's socket because the session was revoked or
  // expired. A cheap no-retry probe decides whether the session is really gone;
  // only then does the tab drop its signed-in UI and cached private data.
  useEffect(() => {
    socketService.setServerDisconnectHandler(() => {
      const epoch = sessionEpochRef.current;
      void api.revalidateSession().then((alive) => {
        if (!alive && epoch === sessionEpochRef.current) handleSessionEndedRef.current();
      });
    });
    return () => socketService.setServerDisconnectHandler(null);
  }, []);

  useEffect(() => {
    currentUserIdRef.current = session.currentUser.id;
  }, [session.currentUser.id]);

  const openers = useEventOpeners({
    eventState,
    isAuthenticated: session.isAuthenticated,
    addToast,
    toastText,
    sessionEpochRef,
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
    sessionEpochRef,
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
    startOnboarding: session.startOnboarding,
    loadMemberData: session.loadMemberData,
    sessionEpochRef,
  });

  const invites = useInviteActions({
    invites: inviteState.invites,
    setInvites: inviteState.setInvites,
    recordInviteDecision: inviteState.recordInviteDecision,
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
    sessionEpochRef,
    feedRefreshIdRef: eventState.feedRefreshIdRef,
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
    sessionEpochRef,
    feedRefreshIdRef: eventState.feedRefreshIdRef,
  });

  // Re-entering the chat route is a read event for the thread that stayed
  // selected while another page was open: a message that arrived meanwhile
  // left its badge set even though the thread is visible again. Re-selecting
  // persists the server read marker (and no-ops when the thread is read).
  // A guest can open a public event card before the session finishes
  // hydrating. That first open skips the private detail request; refetch it
  // once authentication resolves so the same dialog gains the host data.
  const wasAuthenticatedRef = useRef(session.isAuthenticated);
  const selectedEventId = eventState.selectedEvent?.id;
  const setSelectedEvent = eventState.setSelectedEvent;
  useEffect(() => {
    const becameAuthenticated = !wasAuthenticatedRef.current && session.isAuthenticated;
    wasAuthenticatedRef.current = session.isAuthenticated;
    if (!becameAuthenticated || !selectedEventId) return;
    const epoch = sessionEpochRef.current;
    const request = ++eventState.eventOpenRequest.current;
    void api.getEventById(selectedEventId).then((fresh) => {
      if (epoch !== sessionEpochRef.current || request !== eventState.eventOpenRequest.current) {
        return;
      }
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
      setSelectedEvent((current) => mergeSelectedEvent(current, fresh));
    });
  }, [
    session.isAuthenticated,
    selectedEventId,
    setSelectedEvent,
    addToast,
    toastText,
    sessionEpochRef,
    eventState.eventOpenRequest,
  ]);

  const chatActiveConvId = chat.activeConvId;
  const selectChatConversation = chat.selectConversation;
  const previousPathnameRef = useRef(pathname);
  useEffect(() => {
    const previousPathname = previousPathnameRef.current;
    previousPathnameRef.current = pathname;
    const reopenId = activeThreadToReopen(previousPathname, pathname, chatActiveConvId);
    if (reopenId) void selectChatConversation(reopenId);
  }, [pathname, chatActiveConvId, selectChatConversation]);

  const handleSendMessage = async (conversationId: string, text: string) => {
    return chat.chatSession.handleSendMessage(conversationId, text);
  };

  /**
   * Re-issue the request the current route depends on. A connectivity notice
   * that only re-renders cached state would tell the member the outage is over
   * while the page still shows pre-outage data.
   */
  const refreshCurrentView = async (): Promise<void> => {
    const path = pathname.replace(/^\/(?:fa|sv|en)(?=\/|$)/, '') || '/';
    const jobs: Promise<unknown>[] = [];
    const openEvent = eventState.selectedEvent;

    if (openEvent) {
      const epoch = sessionEpochRef.current;
      const request = ++eventState.eventOpenRequest.current;
      jobs.push(
        api.getEventById(openEvent.id).then((fresh) => {
          if (
            !fresh ||
            epoch !== sessionEpochRef.current ||
            request !== eventState.eventOpenRequest.current
          ) {
            return;
          }
          eventState.setSelectedEvent((current) => mergeSelectedEvent(current, fresh));
        })
      );
    }

    if (path.startsWith('/nearby')) {
      jobs.push(nearby.refreshNearby());
    } else if (path.startsWith('/invites')) {
      jobs.push(chat.refreshInvites());
    } else if (path.startsWith('/chat')) {
      jobs.push(chat.refreshConversations());
      jobs.push(chat.chatSession.reloadActiveConversationMessages());
    } else if (path.startsWith('/profile')) {
      jobs.push(session.refreshCurrentUser());
    } else if (path === '/' || path.startsWith('/events') || jobs.length === 0) {
      const request = ++eventState.feedRefreshIdRef.current;
      jobs.push(
        api.getEvents().then((fresh) => {
          if (fresh && request === eventState.feedRefreshIdRef.current) {
            eventState.setEvents(fresh);
          }
        })
      );
    }

    await Promise.allSettled(jobs);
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
  // A returning member can have accepted a previous version. The prompt is
  // global and blocking, but onboarding stays first so a new account chooses
  // its city before it is asked about changed rules.
  const needsGuidelines = Boolean(
    session.isAuthenticated &&
      !session.isOnboarding &&
      session.currentUser.guidelinesVersion !== COMMUNITY_GUIDELINES_VERSION
  );

  // The dialog has no trigger to return focus to at boot. Once consent lands,
  // move focus to the page heading instead of letting Modal restore it to
  // `body`; the timeout runs after both the unmount and that restore.
  const handleGuidelinesAccept = async (version: string) => {
    const result = await session.handleAcceptGuidelines(version);
    if (result === 'success') window.setTimeout(focusMainHeading, 0);
    return result;
  };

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
    nearbyError: nearby.nearbyError,
    nearbyLoading: nearby.nearbyLoading,
    nearbyLoadingMore: nearby.nearbyLoadingMore,
    nearbyHasMore: nearby.nearbyHasMore,
    nearbyFilters: nearby.nearbyFilters,
    invites: inviteState.invites,
    invitesError: inviteState.invitesError,
    conversations: chat.conversations,
    conversationsError: chat.conversationsError,
    activeConvId: chat.activeConvId,
    // Selecting a thread joins its room, clears its badge and loads history.
    setActiveConvId: chat.selectConversation,
    messagesMap: chat.messagesMap,
    messagePages: chat.messagePages,
    pendingInvitesCount,
    unreadMessagesCount,
    notifications: notifications.notifications,
    unreadNotificationsCount,
    notificationsPanelOpen: notifications.notificationsOpen,
    notificationsError: notifications.notificationsError,
    setNotificationsPanelOpen: notifications.setNotificationsOpen,
    setNotificationsError: notifications.setNotificationsError,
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
    refreshNearby: nearby.refreshNearby,
    ensureNearbyLoaded: nearby.ensureNearbyLoaded,
    loadMoreNearby: nearby.loadMoreNearby,
    setNearbyFilters: nearby.setNearbyFilters,
    refreshCurrentView,
    refreshInvites: chat.refreshInvites,
    refreshConversations: chat.refreshConversations,
    handleUpdateProfile: profile.handleUpdateProfile,
    handleTogglePrivateMode: profile.handleTogglePrivateMode,
    handleToggleHosting: profile.handleToggleHosting,
    handleAuthSuccess: session.handleAuthSuccess,
    handleLogout: session.handleLogout,
    handleGuidelinesSignOut: session.handleGuidelinesSignOut,
    handleLogoutAll: session.handleLogoutAll,
    handleAcceptGuidelines: session.handleAcceptGuidelines,
    handleSessionEnded: session.handleSessionEnded,
    getSessionEpoch: () => sessionEpochRef.current,
    handleBlockUser: safety.handleBlockUser,
    handleReport: safety.handleReport,
    markNotificationRead: notifications.markNotificationRead,
    markAllNotificationsRead: notifications.markAllNotificationsRead,
    refreshCurrentUser: session.refreshCurrentUser,
    isOnboarding: session.isOnboarding,
    completeOnboarding: session.completeOnboarding,
    openAuthModal: modalState.openAuthModal,
    selectedEvent: eventState.selectedEvent,
    openEventDetail: openers.openEventDetail,
    openEventById: openers.openEventById,
    openCreateEvent: appOpeners.openCreateEvent,
    isCreateEventOpen: eventState.isCreateEventOpen,
    openEditEvent: appOpeners.openEditEvent,
    openCopyEvent: appOpeners.openCopyEvent,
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

      {/* The blocking consent dialog owns its one failure announcement. The
          global notice would otherwise announce the same 500 behind it. */}
      {!needsGuidelines &&
        !(notifications.notificationsOpen && notifications.notificationsError) && (
          <ConnectionNotice lang={lang} onRetry={refreshCurrentView} />
        )}

      {children}

      <GlobalModals
        selectedEvent={eventState.selectedEvent}
        editingEvent={eventState.editingEvent}
        copiedEvent={eventState.copiedEvent}
        isCreateEventOpen={eventState.isCreateEventOpen}
        selectedUser={modalState.selectedUser}
        inviteToEventUser={modalState.inviteToEventUser}
        suggestPlanUser={modalState.suggestPlanUser}
        isEditProfileOpen={modalState.isEditProfileOpen}
        isAuthModalOpen={modalState.isAuthModalOpen}
        authModalMode={modalState.authModalMode}
        reportTarget={modalState.reportTarget}
        onDecideAttendee={events.handleDecideAttendee}
        onRemoveAttendee={events.handleRemoveAttendee}
        onDeleteEvent={events.handleDeleteEvent}
        onCloseEvent={eventState.closeEventDetail}
        onEditEvent={appOpeners.openEditEvent}
        onCloseCreate={() => {
          eventState.setIsCreateEventOpen(false);
          eventState.setEditingEvent(null);
          eventState.setCopiedEvent(null);
        }}
        onCloseUser={modalState.closeUserProfile}
        onCloseInvite={modalState.closeInviteToEvent}
        onCloseSuggest={modalState.closeSuggestPlan}
        onCloseEditProfile={modalState.closeEditProfile}
        onCloseAuth={modalState.closeAuthModal}
        onCloseReport={modalState.closeReport}
        connectionNotice={
          <ConnectionNotice lang={lang} onRetry={refreshCurrentView} inline />
        }
      />

      {session.isOnboarding && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-title"
          className="fixed inset-0 z-[70] overflow-y-auto bg-paper"
        >
          <div className="flex min-h-full items-center justify-center px-4 py-12">
            <OnboardingSteps
              lang={lang}
              user={session.currentUser}
              onComplete={profile.handleOnboardingComplete}
              onSignOut={session.handleLogout}
            />
          </div>
        </div>
      )}

      {needsGuidelines && (
        <GuidelinesUpdateModal
          lang={lang}
          version={COMMUNITY_GUIDELINES_VERSION}
          onAccept={handleGuidelinesAccept}
          onSignOut={session.handleGuidelinesSignOut}
        />
      )}
    </AppContext.Provider>
  );
};
