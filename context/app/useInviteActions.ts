'use client';

import type { Dispatch, SetStateAction } from 'react';
import type { ChatConversation, EventItem, InviteItem, InvitePlan, User } from '@/lib/types';
import type { DICTIONARY, Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import { flowErrorMessage } from '@/lib/flowErrors';

interface UseInviteActionsOptions {
  invites: { received: InviteItem[]; sent: InviteItem[] };
  setInvites: Dispatch<SetStateAction<{ received: InviteItem[]; sent: InviteItem[] }>>;
  currentUser: User;
  nearbyUsers: User[];
  /** Members opened from an event guest list are not always in nearby. */
  knownUsers: User[];
  events: EventItem[];
  setEvents: Dispatch<SetStateAction<EventItem[]>>;
  lang: Language;
  t: (typeof DICTIONARY)['fa'];
  addToast: (message: string, type?: 'success' | 'error') => void;
  toastText: (fa: string, sv: string, en: string) => string;
  applyConversations: (conversations: ChatConversation[]) => void;
  selectConversation: (conversationId: string | null) => Promise<void>;
}

export function useInviteActions({
  invites,
  setInvites,
  currentUser,
  nearbyUsers,
  knownUsers,
  events,
  setEvents,
  lang,
  t,
  addToast,
  toastText,
  applyConversations,
  selectConversation,
}: UseInviteActionsOptions) {
  const findUser = (userId: string) =>
    nearbyUsers.find((user) => user.id === userId) ??
    knownUsers.find((user) => user.id === userId);

  const handleSendEventInvite = async (userId: string, eventId: string) => {
    const targetUser = findUser(userId);
    const targetEvent = events.find((event) => event.id === eventId);
    if (!targetUser || !targetEvent) return;

    const newInvite: InviteItem = {
      id: `inv_sent_${Date.now()}`,
      type: 'EVENT',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      recipient: targetUser,
      sender: currentUser,
      event: targetEvent,
    };

    setInvites((previous) => ({ ...previous, sent: [newInvite, ...previous.sent] }));

    const result = await api.sendInvite({ recipientId: userId, type: 'EVENT', eventId });
    if (!result.success) {
      setInvites((previous) => ({
        ...previous,
        sent: previous.sent.filter((invite) => invite.id !== newInvite.id),
      }));
      addToast(
        flowErrorMessage(
          result.code,
          lang,
          result.message,
          toastText(
            'ارسال دعوت‌نامه ناموفق بود.',
            'Det gick inte att skicka inbjudan.',
            'Could not send the invitation.'
          )
        ),
        'error'
      );
      return;
    }
    addToast(
      toastText(
        `دعوت‌نامه برای ${targetUser.name} ارسال شد!`,
        `Inbjudan skickades till ${targetUser.name}.`,
        `Invitation sent to ${targetUser.name}.`
      )
    );
  };

  const handleSendPlanInvite = async (userId: string, plan: InvitePlan) => {
    const targetUser = findUser(userId);
    if (!targetUser) return;

    const newInvite: InviteItem = {
      id: `inv_sent_${Date.now()}`,
      type: 'PLAN',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      recipient: targetUser,
      sender: currentUser,
      plan,
    };

    setInvites((previous) => ({ ...previous, sent: [newInvite, ...previous.sent] }));

    const result = await api.sendInvite({
      recipientId: userId,
      type: 'PLAN',
      planType: plan.type,
      planWhen: plan.when,
      planLocation: plan.location,
      planNote: plan.note,
    });
    if (!result.success) {
      setInvites((previous) => ({
        ...previous,
        sent: previous.sent.filter((invite) => invite.id !== newInvite.id),
      }));
      addToast(
        flowErrorMessage(
          result.code,
          lang,
          result.message,
          toastText(
            'ارسال پیشنهاد قرار ناموفق بود.',
            'Det gick inte att skicka fikaförslaget.',
            'Could not send the plan suggestion.'
          )
        ),
        'error'
      );
      return;
    }
    addToast(
      toastText(
        `پیشنهاد قرار برای ${targetUser.name} ارسال شد!`,
        `Fikaförslag skickat till ${targetUser.name}.`,
        `Plan suggestion sent to ${targetUser.name}.`
      )
    );
  };

  const handleAcceptInvite = async (inviteId: string) => {
    const target = invites.received.find((invite) => invite.id === inviteId);
    if (!target || !target.sender) return;

    setInvites((previous) => ({
      ...previous,
      received: previous.received.map((invite) =>
        invite.id === inviteId ? { ...invite, status: 'ACCEPTED' } : invite
      ),
    }));

    // The server owns the conversation id. The old code invented
    // `conv_<userId>`, so every message sent from the unlocked thread hit a
    // non-existent conversation (404) until the page was reloaded.
    const result = await api.acceptInvite(inviteId);
    if (!result.success) {
      setInvites((previous) => ({
        ...previous,
        received: previous.received.map((invite) =>
          invite.id === inviteId ? { ...invite, status: 'PENDING' } : invite
        ),
      }));
      addToast(
        lang === 'fa'
          ? 'پذیرش دعوت ناموفق بود. دوباره تلاش کنید.'
          : lang === 'sv'
            ? 'Det gick inte att acceptera inbjudan. Försök igen.'
            : 'Could not accept the invite. Please try again.',
        'error'
      );
      return;
    }

    // Accepting an EVENT invite also creates the RSVP row on the server. The
    // cached card still said "join" until a reload; re-read the feed so the
    // button and attendee count match the new relationship.
    if (target.type === 'EVENT' && target.event?.id) {
      const refreshedEvents = await api.getEvents();
      if (refreshedEvents) setEvents(refreshedEvents);
    }

    const convs = await api.getConversations();
    if (convs) applyConversations(convs);

    const convId =
      result.conversationId ||
      convs?.find((conversation) => conversation.participant?.id === target.sender?.id)?.id;
    if (convId) await selectConversation(convId);

    addToast(t.inviteAcceptedToast);
  };

  const handleDeclineInvite = async (inviteId: string) => {
    setInvites((previous) => ({
      ...previous,
      received: previous.received.map((invite) =>
        invite.id === inviteId ? { ...invite, status: 'DECLINED' } : invite
      ),
    }));

    const declined = await api.declineInvite(inviteId);
    if (!declined) {
      setInvites((previous) => ({
        ...previous,
        received: previous.received.map((invite) =>
          invite.id === inviteId ? { ...invite, status: 'PENDING' } : invite
        ),
      }));
      addToast(
        toastText(
          'رد دعوت ناموفق بود. دوباره تلاش کنید.',
          'Det gick inte att avböja inbjudan.',
          'Could not decline the invite.'
        ),
        'error'
      );
      return;
    }
    addToast(toastText('دعوت‌نامه رد شد.', 'Inbjudan avböjdes.', 'Invitation declined.'));
  };

  return {
    handleSendEventInvite,
    handleSendPlanInvite,
    handleAcceptInvite,
    handleDeclineInvite,
  };
}
