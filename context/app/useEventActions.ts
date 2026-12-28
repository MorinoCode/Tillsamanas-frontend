'use client';

import { useRef, type MutableRefObject } from 'react';
import type { EventItem, User } from '@/lib/types';
import type { DICTIONARY, Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import { flowErrorMessage } from '@/lib/flowErrors';
import { rsvpOptimisticUpdate } from '@/lib/chatState';
import { mergeSelectedEvent, sortEventsByStart } from './helpers';
import type { EventState } from './useEventState';

interface UseEventActionsOptions {
  eventState: EventState;
  isAuthenticated: boolean;
  currentUser: User;
  lang: Language;
  t: (typeof DICTIONARY)['fa'];
  addToast: (message: string, type?: 'success' | 'error') => void;
  toastText: (fa: string, sv: string, en: string) => string;
  requestSignIn: () => void;
  sessionEpochRef: MutableRefObject<number>;
}

export function useEventActions({
  eventState,
  isAuthenticated,
  currentUser,
  lang,
  t,
  addToast,
  toastText,
  requestSignIn,
  sessionEpochRef,
}: UseEventActionsOptions) {
  const {
    events,
    setEvents,
    setSelectedEvent,
    setEditingEvent,
    setIsCreateEventOpen,
    feedRefreshIdRef,
  } = eventState;
  const rsvpInFlightRef = useRef<Set<string>>(new Set());

  const clearPrivateFieldsOnLeave = (event: EventItem, nextGoing: boolean): EventItem =>
    !nextGoing && event.hostId !== currentUser.id
      ? {
          ...event,
          privateVenue: null,
          privateDetails: null,
          swishNumber: null,
          swishRecipient: null,
        }
      : event;

  const handleToggleRsvp = async (eventId: string) => {
    if (!isAuthenticated) {
      addToast(
        toastText(
          'برای شرکت در رویداد ابتدا وارد حساب کاربری خود شوید.',
          'Logga in för att delta i evenemanget.',
          'Please sign in to join events.'
        ),
        'error'
      );
      requestSignIn();
      return;
    }

    if (rsvpInFlightRef.current.has(eventId)) return;
    rsvpInFlightRef.current.add(eventId);
    try {
    const epoch = sessionEpochRef.current;
    const target = events.find((event) => event.id === eventId);
    if (!target) {
      // A search result from beyond the cached first page: there is no snapshot
      // to update optimistically, but the tap must still reach the server
      // instead of doing nothing.
      const saved = await api.toggleRsvp(eventId);
      if (epoch !== sessionEpochRef.current) return;
      // The detail dialog can be opened from chat or from a filtered page, so
      // the event may not be in the cached feed. Update the open dialog itself.
      if (saved.success) {
        const nextGoing = saved.isGoing === true;
        setSelectedEvent((previous) =>
          previous && previous.id === eventId
            ? clearPrivateFieldsOnLeave(
                {
                  ...previous,
                  isGoing: nextGoing,
                  rsvpStatus: saved.status ?? null,
                  attendeeCount: saved.attendeeCount ?? previous.attendeeCount,
                },
                nextGoing
              )
            : previous
        );
      }
      addToast(
        saved.success
          ? { fa: 'حضور به‌روزرسانی شد.', sv: 'Anmälan uppdaterad.', en: 'RSVP updated.' }[lang]
          : flowErrorMessage(
              saved.code,
              lang,
              saved.message,
              {
                fa: 'ثبت حضور ناموفق بود. دوباره تلاش کنید.',
                sv: 'Det gick inte att uppdatera anmälan.',
                en: 'Could not update your RSVP.',
              }[lang]
            ),
        saved.success ? 'success' : 'error'
      );
      return;
    }

    // Approval events are not an instant join. Do not paint the button green
    // before the host has decided; the server also counts only APPROVED rows.
    if (
      target.joinPolicy === 'APPROVAL' ||
      target.joinPolicy === 'INVITE_ONLY' ||
      target.rsvpStatus === 'PENDING'
    ) {
      const saved = await api.toggleRsvp(eventId);
      if (epoch !== sessionEpochRef.current) return;
      if (!saved.success) {
        addToast(
          flowErrorMessage(
            saved.code,
            lang,
            saved.message,
            toastText(
              'ثبت درخواست ناموفق بود.',
              'Begäran kunde inte skickas.',
              'Could not send the request.'
            )
          ),
          'error'
        );
        return;
      }
      const nextStatus = saved.status ?? null;
      const nextGoing = saved.isGoing === true;
      setEvents((previous) =>
        previous.map((event) =>
          event.id === eventId
            ? clearPrivateFieldsOnLeave(
                {
                  ...event,
                  isGoing: nextGoing,
                  rsvpStatus: nextStatus,
                  attendeeCount: saved.attendeeCount ?? event.attendeeCount,
                },
                nextGoing
              )
            : event
        )
      );
      setSelectedEvent((previous) =>
        previous && previous.id === eventId
          ? clearPrivateFieldsOnLeave(
              {
                ...previous,
                isGoing: nextGoing,
                rsvpStatus: nextStatus,
                attendeeCount: saved.attendeeCount ?? previous.attendeeCount,
              },
              nextGoing
            )
          : previous
      );
      addToast(
        nextStatus === 'PENDING'
          ? toastText(
              'درخواست شما برای میزبان ارسال شد.',
              'Din begäran har skickats till värden.',
              'Your request was sent to the host.'
            )
          : toastText(
              'درخواست حضور لغو شد.',
              'Din begäran är avbruten.',
              'Your request was cancelled.'
            ),
        'success'
      );
      return;
    }

    const { next, rollback } = rsvpOptimisticUpdate({
      isGoing: target.isGoing,
      attendeeCount: target.attendeeCount,
    });

    const applyRsvp = (snapshot: { isGoing: boolean; attendeeCount: number }) => {
      setEvents((previous) =>
        previous.map((event) =>
          event.id === eventId
            ? { ...event, isGoing: snapshot.isGoing, attendeeCount: snapshot.attendeeCount }
            : event
        )
      );
      setSelectedEvent((previous) =>
        previous && previous.id === eventId
          ? { ...previous, isGoing: snapshot.isGoing, attendeeCount: snapshot.attendeeCount }
          : previous
      );
    };

    applyRsvp(next);
    addToast(
      next.isGoing
        ? toastText(
            `به «${target.title}» پیوستید!`,
            `Du är anmäld till «${target.title}»!`,
            `You joined «${target.title}»!`
          )
        : toastText(
            `حضور در «${target.title}» لغو شد.`,
            `Din anmälan till «${target.title}» är avbokad.`,
            `You cancelled «${target.title}».`
          )
    );

    const saved = await api.toggleRsvp(eventId);
    if (epoch !== sessionEpochRef.current) return;
    if (!saved.success) {
      // The exact prior snapshot, not a recomputation (that was off by two).
      applyRsvp(rollback);
      addToast(
        flowErrorMessage(
          saved.code,
          lang,
          saved.message,
          toastText(
            'ثبت حضور ناموفق بود. دوباره تلاش کنید.',
            'Det gick inte att uppdatera anmälan.',
            'Could not update your RSVP.'
          )
        ),
        'error'
      );
    } else {
      const finalGoing = saved.isGoing ?? next.isGoing;
      if (saved.isGoing !== undefined || saved.attendeeCount !== undefined) {
        applyRsvp({
          isGoing: finalGoing,
          attendeeCount: saved.attendeeCount ?? next.attendeeCount,
        });
      }
      setEvents((previous) =>
        previous.map((event) =>
          event.id === eventId
            ? clearPrivateFieldsOnLeave({ ...event, rsvpStatus: saved.status ?? null }, finalGoing)
            : event
        )
      );
      setSelectedEvent((previous) =>
        previous && previous.id === eventId
          ? clearPrivateFieldsOnLeave({ ...previous, rsvpStatus: saved.status ?? null }, finalGoing)
          : previous
      );
    }
    } finally {
      rsvpInFlightRef.current.delete(eventId);
    }
  };

  const handleCreateEvent = async (eventData: Partial<EventItem>) => {
    if (!eventData.startsAt) return false;
    const epoch = sessionEpochRef.current;
    const tempId = `ev_temp_${Date.now()}`;
    const newEvent: EventItem = {
      id: tempId,
      title: eventData.title || '',
      persianTitle: eventData.persianTitle,
      category: eventData.category || 'CULTURE',
      city: eventData.city || '',
      venue: eventData.venue || '',
      publicArea: eventData.publicArea || eventData.venue || '',
      privateVenue: eventData.privateVenue ?? null,
      privateDetails: eventData.privateDetails ?? null,
      swishNumber: eventData.swishNumber ?? null,
      swishRecipient: eventData.swishRecipient ?? null,
      latitude: eventData.latitude ?? null,
      longitude: eventData.longitude ?? null,
      joinPolicy: eventData.joinPolicy ?? 'OPEN',
      startsAt: eventData.startsAt,
      endsAt: eventData.endsAt ?? null,
      priceSEK: eventData.priceSEK || 0,
      isFree: eventData.isFree ?? true,
      imageUrl: eventData.imageUrl || '',
      spotsLeft: eventData.spotsLeft ?? null,
      description: eventData.description || '',
      // Anything a visitor creates is real content, never sample data.
      isDemo: false,
      hostId: currentUser.id,
      hostName: currentUser.name,
      isGoing: true,
      rsvpStatus: 'APPROVED',
      attendeeCount: 1,
    };

    // Invalidate any feed request that started before this creation; a slow
    // initial load must not erase the card the host just made.
    feedRefreshIdRef.current += 1;
    // The feed is ordered by start time (soonest first), so insert in place
    // instead of prepending: a gathering three weeks out must not appear above
    // tomorrow's until the next reload.
    setEvents((previous) => sortEventsByStart([...previous, newEvent]));

    const created = await api.createEvent({
      title: newEvent.title,
      category: newEvent.category,
      city: newEvent.city,
      venue: newEvent.venue,
      publicArea: newEvent.publicArea,
      privateVenue: newEvent.privateVenue,
      privateDetails: newEvent.privateDetails,
      swishNumber: newEvent.swishNumber,
      swishRecipient: newEvent.swishRecipient,
      latitude: newEvent.latitude,
      longitude: newEvent.longitude,
      joinPolicy: newEvent.joinPolicy,
      startsAt: newEvent.startsAt,
      endsAt: newEvent.endsAt ?? null,
      priceSEK: newEvent.priceSEK,
      isFree: newEvent.isFree,
      imageUrl: newEvent.imageUrl,
      description: newEvent.description,
      ...(newEvent.spotsLeft != null ? { spotsLeft: newEvent.spotsLeft } : {}),
    });
    if (epoch !== sessionEpochRef.current) return false;
    if (!created?.id) {
      setEvents((previous) => previous.filter((event) => event.id !== tempId));
      const verificationMessage =
        created?.code === 'HOST_VERIFICATION_REQUIRED'
          ? lang === 'fa'
            ? 'برای ساخت ایونت ابتدا ایمیل خود را تأیید کنید. اگر به ایمیل دسترسی ندارید، از پشتیبانی درخواست بازبینی دستی کنید.'
            : lang === 'sv'
              ? 'Verifiera din e-post innan du skapar ett evenemang. Om du inte kan det, be supporten om manuell granskning.'
              : 'Verify your email before hosting. If you cannot, ask support for a manual review.'
          : null;
      addToast(
        verificationMessage ||
          flowErrorMessage(
            created?.code,
            lang,
            created?.error,
            lang === 'fa'
              ? 'ثبت رویداد ناموفق بود. دوباره تلاش کنید.'
              : lang === 'sv'
                ? 'Det gick inte att skapa evenemanget. Försök igen.'
                : 'Could not create the event. Please try again.'
          ),
        'error'
      );
      return false;
    }

    // Swap the optimistic id for the persisted one, otherwise details/RSVP for
    // the new card target a row that does not exist on the server.
    setEvents((previous) =>
      previous.map((event) => (event.id === tempId ? { ...event, id: created.id! } : event))
    );
    addToast(t.createEventSuccess);
    return true;
  };

  const handleUpdateEvent = async (eventId: string, eventData: Partial<EventItem>) => {
    const epoch = sessionEpochRef.current;
    const result = await api.updateEvent(eventId, {
      ...(eventData.title !== undefined ? { title: eventData.title } : {}),
      ...(eventData.category !== undefined ? { category: eventData.category } : {}),
      ...(eventData.city !== undefined ? { city: eventData.city } : {}),
      ...(eventData.venue !== undefined ? { venue: eventData.venue } : {}),
      ...(eventData.publicArea !== undefined ? { publicArea: eventData.publicArea } : {}),
      ...(eventData.privateVenue !== undefined ? { privateVenue: eventData.privateVenue } : {}),
      ...(eventData.privateDetails !== undefined
        ? { privateDetails: eventData.privateDetails }
        : {}),
      ...(eventData.swishNumber !== undefined ? { swishNumber: eventData.swishNumber } : {}),
      ...(eventData.swishRecipient !== undefined
        ? { swishRecipient: eventData.swishRecipient }
        : {}),
      ...(eventData.latitude !== undefined ? { latitude: eventData.latitude } : {}),
      ...(eventData.longitude !== undefined ? { longitude: eventData.longitude } : {}),
      ...(eventData.joinPolicy !== undefined ? { joinPolicy: eventData.joinPolicy } : {}),
      ...(eventData.startsAt !== undefined ? { startsAt: eventData.startsAt } : {}),
      ...(eventData.endsAt !== undefined ? { endsAt: eventData.endsAt } : {}),
      ...(eventData.priceSEK !== undefined ? { priceSEK: eventData.priceSEK } : {}),
      ...(eventData.imageUrl !== undefined ? { imageUrl: eventData.imageUrl } : {}),
      ...(eventData.description !== undefined
        ? { description: eventData.description }
        : {}),
      ...(eventData.spotsLeft !== undefined ? { spotsLeft: eventData.spotsLeft } : {}),
    });
    if (epoch !== sessionEpochRef.current) return false;

    if (!result.success || !result.event) {
      addToast(
        flowErrorMessage(
          result.code,
          lang,
          result.message,
          lang === 'fa'
            ? 'ویرایش رویداد ناموفق بود.'
            : lang === 'sv'
              ? 'Det gick inte att uppdatera evenemanget.'
              : 'Could not update the event.'
        ),
        'error'
      );
      return false;
    }

    setEvents((previous) =>
      previous.map((event) =>
        event.id === eventId
          ? { ...event, ...result.event, isGoing: event.isGoing, attendeeCount: result.event!.attendeeCount }
          : event
      )
    );
    setSelectedEvent((previous) =>
      previous && previous.id === eventId ? { ...previous, ...result.event } : previous
    );
    setEditingEvent(null);
    setIsCreateEventOpen(false);
    addToast(
      result.notificationWarning
        ? lang === 'fa'
          ? 'رویداد ذخیره شد، ولی اطلاع‌رسانی به مهمان‌ها در صف قرار نگرفت.'
          : lang === 'sv'
            ? 'Evenemanget sparades, men aviseringarna till gästerna kunde inte köas.'
            : 'Event saved, but attendee notifications could not be queued.'
        : lang === 'fa'
          ? 'رویداد به‌روزرسانی شد.'
          : lang === 'sv'
            ? 'Evenemanget uppdaterades.'
            : 'Event updated.'
    );
    return true;
  };

  const handleCancelEvent = async (eventId: string) => {
    const reason = window.prompt(
      lang === 'fa'
        ? 'دلیل لغو (اختیاری، فقط برای مهمانان نمایش داده می‌شود):'
        : lang === 'sv'
          ? 'Anledning till att evenemanget ställs in (valfritt, visas för gästerna):'
          : 'Reason for cancelling (optional, shown to guests):'
    );
    if (reason === null) return;
    const epoch = sessionEpochRef.current;
    const result = await api.cancelEvent(eventId, reason.trim() || undefined);
    if (epoch !== sessionEpochRef.current) return;
    if (!result.success) {
      addToast(
        result.message ||
          (lang === 'fa'
            ? 'لغو رویداد ناموفق بود.'
            : lang === 'sv'
              ? 'Det gick inte att ställa in evenemanget.'
              : 'Could not cancel the event.'),
        'error'
      );
      return;
    }

    const cancelledAt = new Date().toISOString();
    const cancelledReason = reason.trim() || undefined;
    setEvents((previous) =>
      previous.map((event) =>
        event.id === eventId ? { ...event, cancelledAt, cancelledReason } : event
      )
    );
    setSelectedEvent((previous) =>
      previous && previous.id === eventId
        ? { ...previous, cancelledAt, cancelledReason }
        : previous
    );
    addToast(
      result.notificationWarning
        ? lang === 'fa'
          ? 'رویداد لغو شد، ولی اطلاع‌رسانی به مهمان‌ها در صف قرار نگرفت.'
          : lang === 'sv'
            ? 'Evenemanget ställdes in, men aviseringarna till gästerna kunde inte köas.'
            : 'Event cancelled, but attendee notifications could not be queued.'
        : lang === 'fa'
          ? 'رویداد لغو شد و به مهمان‌ها اطلاع داده می‌شود.'
          : lang === 'sv'
            ? 'Evenemanget ställdes in. Gästerna meddelas.'
            : 'Event cancelled. Attendees are being notified.'
    );
  };

  const handleDecideAttendee = async (
    eventId: string,
    userId: string,
    approve: boolean,
    reason?: string
  ) => {
    const epoch = sessionEpochRef.current;
    const result = await api.decideAttendee(eventId, userId, approve, reason);
    if (epoch !== sessionEpochRef.current) return false;
    if (!result.success) {
      addToast(
        result.message ||
          (lang === 'fa'
            ? 'تصمیم ثبت نشد.'
            : lang === 'sv'
              ? 'Beslutet kunde inte sparas.'
              : 'Could not save the decision.'),
        'error'
      );
      return false;
    }
    const refreshed = await api.getEventById(eventId);
    if (epoch !== sessionEpochRef.current) return false;
    if (refreshed) {
      // The host can close this dialog and open another event while the
      // decision request is still in flight. A late response must only update
      // the event it belongs to, never replace the dialog now on screen.
      setSelectedEvent((current) =>
        current?.id === eventId ? mergeSelectedEvent(current, refreshed) : current
      );
      setEvents((previous) =>
        previous.map((event) =>
          event.id === eventId
            ? { ...event, attendeeCount: refreshed.attendeeCount }
            : event
        )
      );
    } else {
      // The decision is already committed. Keep the host's open row in sync
      // even when the follow-up detail request is temporarily unavailable.
      const nextStatus = approve ? 'APPROVED' : 'REJECTED';
      setSelectedEvent((previous) =>
        previous && previous.id === eventId && previous.attendees
          ? {
              ...previous,
              attendees: previous.attendees.map((attendee) =>
                attendee.id === userId
                  ? {
                      ...attendee,
                      status: nextStatus,
                      decidedAt: new Date().toISOString(),
                      decisionReason: reason || null,
                      context: undefined,
                    }
                  : attendee
              ),
            }
          : previous
      );
    }
    addToast(
      approve
        ? lang === 'fa'
          ? 'مهمان تأیید شد.'
          : lang === 'sv'
            ? 'Gästen godkändes.'
            : 'Guest approved.'
        : lang === 'fa'
          ? 'درخواست رد شد.'
          : lang === 'sv'
            ? 'Begäran avslogs.'
            : 'Request declined.'
    );
    return true;
  };

  const handleRemoveAttendee = async (eventId: string, userId: string, reason?: string) => {
    const epoch = sessionEpochRef.current;
    const result = await api.removeAttendee(eventId, userId, reason);
    if (epoch !== sessionEpochRef.current) return false;
    if (!result.success) {
      addToast(
        toastText('مهمان حذف نشد.', 'Gästen kunde inte tas bort.', 'Could not remove the guest.'),
        'error'
      );
      return false;
    }
    const refreshed = await api.getEventById(eventId);
    if (epoch !== sessionEpochRef.current) return false;
    if (refreshed) {
      setSelectedEvent((current) => mergeSelectedEvent(current, refreshed));
      setEvents((previous) =>
        previous.map((event) =>
          event.id === eventId ? { ...event, attendeeCount: refreshed.attendeeCount } : event
        )
      );
    } else {
      // The removal is saved even when this follow-up read fails.
      setSelectedEvent((current) =>
        current?.id === eventId
          ? {
              ...current,
              attendees: current.attendees?.map((attendee) =>
                attendee.id === userId
                  ? { ...attendee, status: 'REJECTED', decisionReason: reason ?? null }
                  : attendee
              ),
            }
          : current
      );
    }
    addToast(
      toastText('مهمان از رویداد حذف شد.', 'Gästen togs bort.', 'The guest was removed.')
    );
    return true;
  };

  const handleDeleteEvent = async (eventId: string) => {
    const epoch = sessionEpochRef.current;
    const result = await api.deleteEventPermanently(eventId);
    if (epoch !== sessionEpochRef.current) return;
    if (!result.success) {
      addToast(
        flowErrorMessage(
          result.code,
          lang,
          undefined,
          toastText(
            'رویداد حذف نشد. دوباره تلاش کنید.',
            'Evenemanget kunde inte raderas. Försök igen.',
            'Could not delete the event. Please try again.'
          )
        ),
        'error'
      );
      return;
    }
    // A feed response already in flight must not bring the event back.
    feedRefreshIdRef.current += 1;
    setEvents((previous) => previous.filter((event) => event.id !== eventId));
    setSelectedEvent((current) => (current?.id === eventId ? null : current));
    addToast(toastText('رویداد حذف شد.', 'Evenemanget raderades.', 'Event deleted.'));
  };

  return {
    handleRemoveAttendee,
    handleDeleteEvent,
    handleToggleRsvp,
    handleCreateEvent,
    handleUpdateEvent,
    handleCancelEvent,
    handleDecideAttendee,
  };
}
