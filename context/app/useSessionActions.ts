'use client';

import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { ChatConversation, EventItem, InviteItem, NotificationItem, User } from '@/lib/types';
import type { DICTIONARY } from '@/lib/i18n';
import type { ReportTarget } from '@/components/app/modals/ReportModal';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import { GUEST_USER } from './constants';
import type { NearbyResult } from './useNearby';
import { loadMemberSnapshot } from './sessionData';

interface UseSessionActionsOptions {
  t: (typeof DICTIONARY)['fa'];
  addToast: (message: string, type?: 'success' | 'error') => void;
  currentUserIdRef: MutableRefObject<string>;
  feedRefreshIdRef: MutableRefObject<number>;
  setCurrentUser: Dispatch<SetStateAction<User>>;
  setIsAuthenticated: Dispatch<SetStateAction<boolean>>;
  setIsOnboarding: Dispatch<SetStateAction<boolean>>;
  setIsOnline: Dispatch<SetStateAction<boolean>>;
  setEvents: Dispatch<SetStateAction<EventItem[]>>;
  setInvites: Dispatch<SetStateAction<{ received: InviteItem[]; sent: InviteItem[] }>>;
  setInvitesError: (failed: boolean) => void;
  setConversationsError: (failed: boolean) => void;
  setNotifications: Dispatch<SetStateAction<NotificationItem[]>>;
  setUnreadNotifications: (count: number) => void;
  setSelectedUser: Dispatch<SetStateAction<User | null>>;
  setInviteToEventUser: Dispatch<SetStateAction<User | null>>;
  setSuggestPlanUser: Dispatch<SetStateAction<User | null>>;
  setReportTarget: Dispatch<SetStateAction<ReportTarget | null>>;
  setIsEditProfileOpen: Dispatch<SetStateAction<boolean>>;
  applyNearby: (nearby: NearbyResult | null) => void;
  setNearbyError: (failed: boolean) => void;
  resetNearby: () => void;
  resetInvites: () => void;
  resetNotifications: () => void;
  resetChat: () => void;
  resetEventsForGuest: () => number;
  openConversations: (conversations: ChatConversation[]) => Promise<void>;
  sessionEpochRef: MutableRefObject<number>;
}

export function useSessionActions({
  t,
  addToast,
  currentUserIdRef,
  feedRefreshIdRef,
  setCurrentUser,
  setIsAuthenticated,
  setIsOnboarding,
  setIsOnline,
  setEvents,
  setInvites,
  setInvitesError,
  setConversationsError,
  setNotifications,
  setUnreadNotifications,
  setSelectedUser,
  setInviteToEventUser,
  setSuggestPlanUser,
  setReportTarget,
  setIsEditProfileOpen,
  applyNearby,
  setNearbyError,
  resetNearby,
  resetInvites,
  resetNotifications,
  resetChat,
  resetEventsForGuest,
  openConversations,
  sessionEpochRef,
}: UseSessionActionsOptions) {
  const handleAuthSuccess = async (newUser: User, token: string, isNewUser?: boolean) => {
    // Any request from the previous session is now stale.
    const sessionEpoch = ++sessionEpochRef.current;
    const authFeedRequest = ++feedRefreshIdRef.current;
    currentUserIdRef.current = newUser.id;
    setCurrentUser(newUser);
    setIsAuthenticated(true);
    setIsOnline(true);
    // A new account must not inherit the previous session's list, bubbles or
    // active thread (reset also clears the active id).
    resetChat();
    resetInvites();
    resetNotifications();
    // Sign-in is an account boundary: one handshake without the previous
    // member's rooms. The token listener handles refresh separately.
    socketService.connect(token);
    addToast(t.authSuccessToast || 'ورود با موفقیت انجام شد!');

    if (isNewUser) {
      setIsOnboarding(true);
      // A new account still needs real discovery data (it used to keep the
      // demo profiles until the next full reload).
      try {
        const [evs, nearby] = await Promise.all([api.getEvents(), api.getNearbyUsers()]);
        // A logout can happen while this first discovery request is in flight.
        // The guest must never receive the new account's nearby members.
        if (sessionEpoch !== sessionEpochRef.current) return;
        if (evs && authFeedRequest === feedRefreshIdRef.current) setEvents(evs);
        applyNearby(nearby);
      } catch {
        // Keep the signed-in shell usable; a retry can refresh discovery later.
      }
      return;
    }

    // A returning account can also be mid-onboarding (for example it reloaded
    // after registering but before choosing a city).
    setIsOnboarding(!newUser.city?.trim());

    try {
      await loadMemberSnapshot({
        isCurrent: () => sessionEpoch === sessionEpochRef.current,
        isFeedCurrent: () => authFeedRequest === feedRefreshIdRef.current,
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
    } catch {
      // A partial load must not leave the member signed out or stuck.
    }
  };

  const resetToGuest = () => {
    // The previous session may have left host-only fields in the feed and in
    // the open detail dialog (private address, guest list, isHost). Clear them
    // before a guest can reuse the shared browser, then load the public feed.
    sessionEpochRef.current += 1;
    const guestFeedRequest = resetEventsForGuest();
    socketService.disconnect();
    resetChat();
    setIsAuthenticated(false);
    setIsOnboarding(false);
    setCurrentUser(GUEST_USER);
    currentUserIdRef.current = GUEST_USER.id;
    resetInvites();
    resetNotifications();
    resetNearby();
    setSelectedUser(null);
    setInviteToEventUser(null);
    setSuggestPlanUser(null);
    setReportTarget(null);
    setIsEditProfileOpen(false);
    void api.getEvents().then(
      (publicEvents) => {
        if (guestFeedRequest === feedRefreshIdRef.current) setEvents(publicEvents ?? []);
      },
      () => {
        if (guestFeedRequest === feedRefreshIdRef.current) setEvents([]);
      }
    );
  };

  const signOut = async (announceFailure: boolean) => {
    // Cookie mode cannot clear the HttpOnly credential locally. Only paint the
    // signed-out state after the server confirms revocation; otherwise keep the
    // session and report the failure instead of lying to the member.
    const signedOut = await api.logout();
    if (!signedOut) {
      // A blocking consent dialog owns its own inline failure, so its sign-out
      // path must not add a toast hidden behind the overlay.
      if (announceFailure) addToast(t.logoutErrorToast, 'error');
      return false;
    }
    resetToGuest();
    addToast(t.logoutSuccessToast || 'با موفقیت خارج شدید.');
    return true;
  };

  const handleLogout = () => signOut(true);

  /** Sign out from the blocking consent dialog; the dialog reports failure. */
  const handleGuidelinesSignOut = () => signOut(false);

  /** Revoke every session, including this one, then show the signed-out state. */
  const handleLogoutAll = async () => {
    const result = await api.logoutAll();
    if (result === 'failed') return 'failed';
    resetToGuest();
    // A 401 proves only this session ended. Never claim the other devices did.
    addToast(
      result === 'success' ? t.logoutAllSuccessToast : t.logoutAllExpiredToast
    );
    return result;
  };

  /** Record a fresh acceptance and replace the stale member in shared state. */
  const handleAcceptGuidelines = async (
    version: string
  ): Promise<'success' | 'expired' | 'outdated' | 'failed'> => {
    const epoch = sessionEpochRef.current;
    const result = await api.acceptGuidelines(version);
    // A sign-out or a new sign-in while the request was in flight owns the
    // session now; a late acceptance must not write into it.
    if (epoch !== sessionEpochRef.current) return 'failed';
    if (result.success) {
      setCurrentUser(result.user);
      addToast(t.guidelinesAcceptedToast);
      return 'success';
    }
    if (result.code === 'expired') {
      resetToGuest();
      addToast(t.guidelinesExpiredToast);
      return 'expired';
    }
    return result.code === 'outdated' ? 'outdated' : 'failed';
  };

  // A sibling tab already revoked the shared session. Reset locally without a
  // second logout request or a toast the member did not trigger.
  const handleSessionEnded = () => {
    resetToGuest();
  };

  return {
    handleAuthSuccess,
    handleLogout,
    handleGuidelinesSignOut,
    handleLogoutAll,
    handleAcceptGuidelines,
    handleSessionEnded,
  };
}
