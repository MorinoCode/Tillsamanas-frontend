'use client';

import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { ChatConversation, EventItem, InviteItem, User } from '@/lib/types';
import type { Language } from '@/lib/i18n';
import { DICTIONARY } from '@/lib/i18n';
import { api } from '@/lib/api';

interface UseSafetyActionsOptions {
  lang: Language;
  addToast: (message: string, type?: 'success' | 'error') => void;
  toastText: (fa: string, sv: string, en: string) => string;
  setEvents: Dispatch<SetStateAction<EventItem[]>>;
  setNearbyUsers: Dispatch<SetStateAction<User[]>>;
  setInvites: Dispatch<SetStateAction<{ received: InviteItem[]; sent: InviteItem[] }>>;
  setConversations: Dispatch<SetStateAction<ChatConversation[]>>;
  setSelectedUser: Dispatch<SetStateAction<User | null>>;
  setSelectedEvent: Dispatch<SetStateAction<EventItem | null>>;
  refreshNearby: () => Promise<void>;
  sessionEpochRef: MutableRefObject<number>;
  feedRefreshIdRef: MutableRefObject<number>;
}

export function useSafetyActions({
  lang,
  addToast,
  toastText,
  setEvents,
  setNearbyUsers,
  setInvites,
  setConversations,
  setSelectedUser,
  setSelectedEvent,
  refreshNearby,
  sessionEpochRef,
  feedRefreshIdRef,
}: UseSafetyActionsOptions) {
  /**
   * The server changes the feed and invites on both block and unblock. One
   * helper keeps the refetch and the local safety filter in one place.
   */
  const refreshAfterBlockChange = async (
    userId: string,
    filterBlocked: boolean,
    epoch: number
  ) => {
    const feedRequest = feedRefreshIdRef.current;
    const [evs, invs] = await Promise.all([api.getEvents(), api.getInvites()]);
    if (epoch !== sessionEpochRef.current) return;
    if (evs && feedRequest === feedRefreshIdRef.current) {
      setEvents(filterBlocked ? evs.filter((event) => event.hostId !== userId) : evs);
    }
    if (invs) {
      setInvites(
        filterBlocked
          ? {
              received: invs.received.filter((invite) => invite.sender?.id !== userId),
              sent: invs.sent.filter((invite) => invite.recipient?.id !== userId),
            }
          : invs
      );
    }
  };

  const handleBlockUser = async (userId: string, shouldBlock: boolean) => {
    const epoch = sessionEpochRef.current;
    const ok = shouldBlock ? await api.blockUser(userId) : await api.unblockUser(userId);
    if (epoch !== sessionEpochRef.current) return false;
    if (!ok) {
      addToast(DICTIONARY[lang].blockFailedToast, 'error');
      return false;
    }

    if (shouldBlock) {
      setNearbyUsers((previous) => previous.filter((user) => user.id !== userId));
      // The server also removes the blocker's RSVP from third-party events
      // where the blocked member attends, so a local host filter is not enough.
      await refreshAfterBlockChange(userId, true, epoch);
      if (epoch !== sessionEpochRef.current) return false;
      setSelectedEvent((previous) => {
        if (!previous) return previous;
        // A host-only detail dialog must not stay open with private data after
        // the host is blocked.
        if (previous.hostId === userId) return null;
        // The API removes the blocked member's RSVP from future events. Mirror
        // that here so a stale guest row cannot reopen an actionable profile.
        if (!previous.attendees) return previous;
        return {
          ...previous,
          attendees: previous.attendees.filter((attendee) => attendee.id !== userId),
        };
      });
      setSelectedUser((previous) =>
        previous && previous.id === userId ? { ...previous, isBlockedByMe: true } : previous
      );
    } else {
      setSelectedUser((previous) =>
        previous && previous.id === userId ? { ...previous, isBlockedByMe: false } : previous
      );
      // Unblocking must restore the people and events the block removed from
      // this session; otherwise they stay invisible until a full reload.
      await refreshAfterBlockChange(userId, false, epoch);
      if (epoch !== sessionEpochRef.current) return false;
      void refreshNearby();
    }
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.participant?.id === userId
          ? {
              ...conversation,
              isBlocked: shouldBlock || Boolean(conversation.blockedMe),
              blockedByMe: shouldBlock,
            }
          : conversation
      )
    );
    addToast(
      shouldBlock
        ? toastText('این کاربر بلاک شد.', 'Användaren blockerades.', 'Member blocked.')
        : toastText('بلاک برداشته شد.', 'Blockeringen togs bort.', 'Member unblocked.')
    );
    return true;
  };

  const handleReport = async (input: {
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
  }) => {
    const result = await api.report(input);
    addToast(
      result.success
        ? toastText(
            'گزارش ثبت شد. تیم ایمنی بررسی می‌کند.',
            'Anmälan mottagen. Säkerhetsteamet granskar den.',
            'Report received. The safety team will review it.'
          )
        : result.message ||
            toastText('ثبت گزارش ناموفق بود.', 'Anmälan kunde inte skickas.', 'Could not send the report.'),
      result.success ? 'success' : 'error'
    );
    return result.success;
  };

  return { handleBlockUser, handleReport };
}
