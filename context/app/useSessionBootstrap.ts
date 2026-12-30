'use client';

import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type {
  ChatConversation,
  ChatMessage,
  EventItem,
  InviteItem,
  NotificationItem,
  User,
} from '@/lib/types';
import { api, AuthTransportError } from '@/lib/api';
import { socketService } from '@/lib/socket';
import { wireChatSession, type ChatSession } from '@/lib/chatSession';
import { mergeSelectedEvent } from './helpers';
import { loadMemberSnapshot } from './sessionData';
import type { NearbyResult } from './useNearby';
import { needsProfileCompletion } from '@/lib/profileCompleteness';
import { pathWithoutLocale } from '@/lib/routes';

interface UseSessionBootstrapOptions {
  initialEvents?: EventItem[];
  setIsAuthLoading: Dispatch<SetStateAction<boolean>>;
  setAuthTransportError: Dispatch<SetStateAction<string | null>>;
  setCurrentUser: Dispatch<SetStateAction<User>>;
  setIsAuthenticated: Dispatch<SetStateAction<boolean>>;
  setIsOnboarding: Dispatch<SetStateAction<boolean>>;
  setIsOnline: Dispatch<SetStateAction<boolean>>;
  setEvents: Dispatch<SetStateAction<EventItem[]>>;
  setInvites: Dispatch<SetStateAction<{ received: InviteItem[]; sent: InviteItem[] }>>;
  setInvitesError: (failed: boolean) => void;
  setConversationsError: (failed: boolean) => void;
  setSelectedEvent: Dispatch<SetStateAction<EventItem | null>>;
  setMessagesMap: Dispatch<SetStateAction<Record<string, ChatMessage[]>>>;
  setNotifications: Dispatch<SetStateAction<NotificationItem[]>>;
  setUnreadNotifications: (count: number) => void;
  applyNearby: (nearby: NearbyResult | null) => void;
  setNearbyError: (failed: boolean) => void;
  resetNearby: () => void;
  resetInvites: () => void;
  resetNotifications: () => void;
  resetChat: () => void;
  currentUserIdRef: MutableRefObject<string>;
  pathnameRef: MutableRefObject<string>;
  feedRefreshIdRef: MutableRefObject<number>;
  eventOpenRequest: MutableRefObject<number>;
  chatSession: ChatSession;
  openConversations: (conversations: ChatConversation[]) => Promise<void>;
  refreshNotifications: () => Promise<void>;
  sessionEpochRef: MutableRefObject<number>;
}

/**
 * Mount-only session bootstrap. It authenticates, loads the first data set,
 * and wires the socket handlers for the whole session. The hook is deliberately
 * mount-only: the socket belongs to the session, not to `currentUser`, which is
 * set by this effect and would otherwise disconnect and reload twice.
 */
export function useSessionBootstrap({
  initialEvents,
  setIsAuthLoading,
  setAuthTransportError,
  setCurrentUser,
  setIsAuthenticated,
  setIsOnboarding,
  setIsOnline,
  setEvents,
  setInvites,
  setInvitesError,
  setConversationsError,
  setSelectedEvent,
  setMessagesMap,
  setNotifications,
  setUnreadNotifications,
  applyNearby,
  setNearbyError,
  resetNearby,
  resetInvites,
  resetNotifications,
  resetChat,
  currentUserIdRef,
  pathnameRef,
  feedRefreshIdRef,
  eventOpenRequest,
  chatSession,
  openConversations,
  refreshNotifications,
  sessionEpochRef,
}: UseSessionBootstrapOptions) {
  useEffect(() => {
    let isMounted = true;
    const bootEpoch = sessionEpochRef.current;
    const isCurrent = () => isMounted && sessionEpochRef.current === bootEpoch;

    async function loadData() {
      setIsAuthLoading(true);
      setAuthTransportError(null);
      let auth: Awaited<ReturnType<typeof api.initAuth>> = null;
      try {
        auth = await api.initAuth();
      } catch (error) {
        // A capability mismatch is a deployment bug, not a network blip. Keep
        // the visitor a guest and show a persistent, actionable banner instead
        // of guessing a transport and producing a half-broken session.
        if (!isMounted) return;
        if (error instanceof AuthTransportError) setAuthTransportError(error.message);
      }
      if (!isCurrent()) {
        // A sign-in started while the boot request was in flight. Its own
        // state is newer, but the shell must still leave the loading state.
        if (isMounted) setIsAuthLoading(false);
        return;
      }

      if (auth) {
        currentUserIdRef.current = auth.user.id;
        setCurrentUser(auth.user);
        setIsAuthenticated(true);
        // Any account missing required profile data (name, age, city, or
        // interests) must finish onboarding. Inferring this from the server row
        // closes any reload or re-login bypass after OAuth or email sign-up.
        setIsOnboarding(needsProfileCompletion(auth.user));
        // Connect before the data arrives so joining rooms below lands on a
        // live socket; queued joins are re-emitted on connect anyway.
        socketService.connect(auth.token);
        setIsAuthLoading(false);

        // The server payload is rendered for a guest (isGoing is always false),
        // so an authenticated load must refetch to reflect the viewer's RSVPs.
        // One rejected feed (for example an offline nearby lookup) must not
        // leave the shell stuck in its loading state.
        // A slow first feed must not overwrite a gathering the member creates
        // while it is in flight. Any local feed change advances this token, and
        // the response only applies when it is still the newest request.
        const feedRequest = ++feedRefreshIdRef.current;
        if (needsProfileCompletion(auth.user)) {
          // The API serves an unfinished account only the public feed; the rest
          // is loaded when onboarding completes.
          const feed = await api.getEvents().catch(() => null);
          if (!isCurrent()) return;
          if (feed && feedRequest === feedRefreshIdRef.current) setEvents(feed);
          setIsOnline(api.isOnline);
          return;
        }
        await loadMemberSnapshot({
          isActive: isCurrent,
          isCurrent,
          includeNearby: pathWithoutLocale(pathnameRef.current) === '/nearby',
          isFeedCurrent: () => feedRequest === feedRefreshIdRef.current,
          setEvents,
          applyNearby,
          setNearbyError,
          setInvites,
          setInvitesError,
          setConversationsError,
          setNotifications,
          setUnreadNotifications,
          openConversations,
        });
        if (!isMounted) return;
        setIsOnline(api.isOnline);
        setIsAuthLoading(false);
        return;
      }

      // Guest: the server-rendered list is the first paint, but the live feed is
      // what the visitor sees from the first moment the API answers. `null` means
      // the request failed, so the honest fallback is the server's own snapshot
      // (never fixtures, and never a blank page on a transient outage).
      const seededEvents = initialEvents && initialEvents.length > 0 ? initialEvents : null;
      // A failed live fetch keeps the server snapshot instead of blanking it.
      const evs = (await api.getEvents().catch(() => null)) ?? seededEvents;
      if (!isCurrent()) {
        if (isMounted) setIsAuthLoading(false);
        return;
      }

      if (evs) setEvents(evs);
      setIsOnline(api.isOnline);
      setIsAuthenticated(false);
      resetInvites();
      resetChat();
      resetNearby();
      resetNotifications();
      setIsAuthLoading(false);
    }

    loadData();

    // Registered once for the whole session. The service keeps handlers across
    // connects/reconnects, so a message sent from another device is never
    // missed. The exported glue is what the regression suite tests.
    const unwireChatSession = wireChatSession(socketService, chatSession);

    // Socket frames carry no session identity. Capture the session epoch and
    // the open-detail request token before the request so a late response from
    // the previous member can never replace the next member's dialog.
    const refreshOpenEventDetail = (eventId: string) => {
      const epoch = sessionEpochRef.current;
      const request = ++eventOpenRequest.current;
      void api.getEventById(eventId).then((fresh) => {
        if (!fresh) return;
        if (epoch !== sessionEpochRef.current || request !== eventOpenRequest.current) return;
        setSelectedEvent((current) => mergeSelectedEvent(current, fresh));
      });
    };

    // Persistent notification bell: event changes also refresh the feed so a
    // cancelled or moved event cannot linger in a stale card.
    const unwireNotifications = socketService.onNewNotification((notification) => {
      const kind = notification?.kind;
      if (kind === 'event_changed') {
        if (notification?.changeKind === 'EVENT_HIDDEN' && notification?.eventId) {
          // A hidden event must not be restored by a detail or feed response
          // that was already in flight when moderation hid it.
          eventOpenRequest.current += 1;
          feedRefreshIdRef.current += 1;
          setEvents((previous) =>
            previous.filter((event) => event.id !== notification.eventId)
          );
          setSelectedEvent((previous) =>
            previous?.id === notification.eventId ? null : previous
          );
          // The server scrubbed the conversation context, the open message
          // history and notification rows. Reconcile the copies already on
          // screen so an open chat or bell cannot keep the hidden title.
          chatSession.invalidateEvent(notification.eventId);
          void chatSession.refreshConversations();
          void chatSession.reloadActiveConversationMessages();
          void chatSession.refreshInvites();
          void refreshNotifications();
          return;
        }
        if (notification?.changeKind === 'EVENT_RESTORED' && notification?.eventId) {
          chatSession.invalidateEvent(notification.eventId);
          void chatSession.refreshConversations();
          void chatSession.reloadActiveConversationMessages();
          void chatSession.refreshInvites();
          void refreshNotifications();
        }
        const epoch = sessionEpochRef.current;
        const refreshId = ++feedRefreshIdRef.current;
        void api.getEvents().then((evs) => {
          if (evs && epoch === sessionEpochRef.current && refreshId === feedRefreshIdRef.current) {
            setEvents(evs);
          }
        });
        setSelectedEvent((previous) => {
          if (previous && notification?.eventId === previous.id) {
            refreshOpenEventDetail(previous.id);
          }
          return previous;
        });
        return;
      }
      if (
        kind === 'notification' ||
        kind === 'event_notification' ||
        kind === 'invite_received' ||
        kind === 'invite_accepted'
      ) {
        if (kind === 'event_notification') {
          setSelectedEvent((previous) => {
            if (previous) refreshOpenEventDetail(previous.id);
            return previous;
          });
        }
        void refreshNotifications();
      }
    });
    const unwireHiddenMessages = socketService.onMessageHidden(({ messageId }) => {
      if (!messageId) return;
      setMessagesMap((previous) => {
        const next: Record<string, ChatMessage[]> = {};
        for (const [conversationId, messages] of Object.entries(previous)) {
          next[conversationId] = messages.filter((message) => message.id !== messageId);
        }
        return next;
      });
      void chatSession.refreshConversations();
    });
    const unwireRestoredMessages = socketService.onMessageRestored(({ conversationId }) => {
      if (conversationId) void chatSession.reloadConversationMessages(conversationId);
    });

    // A silent refresh must reach Socket.IO too, keeping the member's rooms.
    // Sign-in is owned by handleAuthSuccess, which resets the account first.
    api.onTokenChange((token, reason) => {
      if (!token) socketService.disconnect();
      else if (reason === 'refresh') socketService.connect(token, true);
    });

    return () => {
      isMounted = false;
      api.onTokenChange(null);
      unwireChatSession();
      unwireNotifications();
      unwireHiddenMessages();
      unwireRestoredMessages();
      chatSession.dispose();
      socketService.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
