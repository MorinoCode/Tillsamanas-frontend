'use client';

import React, { useEffect, useState } from 'react';
import { Ban, Check, Flag, Pencil, Ticket, Trash2 } from '@/components/icons';
import { EventShareRow } from '@/components/app/EventShareRow';
import { api } from '@/lib/api';
import { EventItem } from '@/lib/types';
import { DICTIONARY, Language } from '@/lib/i18n';

interface EventDetailFooterProps {
  event: EventItem;
  viewerIsAuthenticated: boolean;
  canManage: boolean;
  canShareEvent: boolean;
  isCancelled: boolean;
  hasEnded: boolean;
  lang: Language;
  onEdit?: (event: EventItem) => void;
  onCopy?: (event: EventItem) => void;
  onCancel?: (eventId: string) => void;
  onDelete?: (eventId: string) => void;
  onBlockHost?: (hostId: string, blocked: boolean) => void;
  onReportEvent?: (eventId: string) => void;
  onToggleRsvp: (eventId: string) => void;
}

export const EventDetailFooter: React.FC<EventDetailFooterProps> = ({
  event,
  viewerIsAuthenticated,
  canManage,
  canShareEvent,
  isCancelled,
  hasEnded,
  lang,
  onEdit,
  onCopy,
  onCancel,
  onDelete,
  onBlockHost,
  onReportEvent,
  onToggleRsvp,
}) => {
  const t = DICTIONARY[lang];
  const [bookmarked, setBookmarked] = useState(Boolean(event.isBookmarked));
  const [followingHost, setFollowingHost] = useState(false);
  const [waitlisted, setWaitlisted] = useState(event.rsvpStatus === 'WAITLISTED');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setBookmarked(Boolean(event.isBookmarked));
    setWaitlisted(event.rsvpStatus === 'WAITLISTED');
    setActionError(null);
  }, [event.id, event.isBookmarked, event.rsvpStatus]);

  useEffect(() => {
    if (
      !viewerIsAuthenticated ||
      !event.hostId ||
      event.isHost ||
      event.isDemo ||
      typeof api.listFollowing !== 'function'
    ) {
      setFollowingHost(false);
      return;
    }
    let active = true;
    void Promise.resolve(api.listFollowing()).then((ids) => {
      if (active && ids) {
        setFollowingHost(ids.includes(event.hostId!));
      }
    });
    return () => {
      active = false;
    };
  }, [viewerIsAuthenticated, event.hostId, event.isHost, event.isDemo]);

  const isFull =
    event.spotsLeft != null && event.attendeeCount >= event.spotsLeft && !event.isGoing;
  const canJoinWaitlist =
    isFull &&
    viewerIsAuthenticated &&
    !event.isDemo &&
    (event.joinPolicy === undefined || event.joinPolicy === 'OPEN');

  const failLabel =
    lang === 'fa'
      ? 'عملیات انجام نشد. دوباره تلاش کنید.'
      : lang === 'sv'
        ? 'Åtgärden misslyckades. Försök igen.'
        : 'Action failed. Please try again.';

  const handleBookmark = async () => {
    if (busyAction) return;
    setBusyAction('bookmark');
    setActionError(null);
    const next = !bookmarked;
    try {
      const ok = await api.setBookmark(event.id, next);
      if (ok) setBookmarked(next);
      else setActionError(failLabel);
    } finally {
      setBusyAction(null);
    }
  };

  const handleFollowHost = async () => {
    if (!event.hostId || busyAction) return;
    setBusyAction('follow');
    setActionError(null);
    const next = !followingHost;
    try {
      const ok = await api.setFollowHost(event.hostId, next);
      if (ok) setFollowingHost(next);
      else setActionError(failLabel);
    } finally {
      setBusyAction(null);
    }
  };

  const handleWaitlist = async () => {
    if (busyAction) return;
    setBusyAction('waitlist');
    setActionError(null);
    try {
      if (waitlisted) {
        const ok = await api.leaveWaitlist(event.id);
        if (ok) setWaitlisted(false);
        else setActionError(failLabel);
      } else {
        const res = await api.joinWaitlist(event.id);
        if (res.success) setWaitlisted(true);
        else setActionError(failLabel);
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      {canManage && !isCancelled && !hasEnded ? (
        <div className="mb-3 flex gap-2">
          <button
            type="button"
            onClick={() => onEdit?.(event)}
            className="btn-ghost min-h-11 flex-1 py-2.5 text-xs"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'fa' ? 'ویرایش' : lang === 'sv' ? 'Redigera' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={() => {
              const confirmed = window.confirm(
                lang === 'fa'
                  ? 'این رویداد لغو شود؟ به همهٔ مهمان‌ها اطلاع داده می‌شود.'
                  : lang === 'sv'
                    ? 'Ställ in det här evenemanget? Alla anmälda meddelas.'
                    : 'Cancel this event? Every attendee will be notified.'
              );
              if (confirmed) onCancel?.(event.id);
            }}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-berry/25 bg-berry/10 py-2.5 text-xs font-bold text-berry transition hover:bg-berry/15"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'fa' ? 'لغو رویداد' : lang === 'sv' ? 'Ställ in' : 'Cancel event'}
          </button>
        </div>
      ) : null}

      {canManage && onCopy ? (
        <button
          type="button"
          onClick={() => onCopy(event)}
          className="btn-ghost mb-3 min-h-11 w-full py-2.5 text-xs"
        >
          {lang === 'fa'
            ? 'ساخت رویداد تازه از روی این'
            : lang === 'sv'
              ? 'Skapa ett nytt utifrån det här'
              : 'Create a new event from this one'}
        </button>
      ) : null}

      {/* The server refuses while anybody holds or asked for a place. */}
      {canManage && onDelete && event.attendees?.length === 0 ? (
        <button
          type="button"
          onClick={() => {
            const confirmed = window.confirm(
              lang === 'fa'
                ? 'این رویداد و همهٔ نظرهای آن برای همیشه حذف شود؟ این کار برگشت‌پذیر نیست.'
                : lang === 'sv'
                  ? 'Radera evenemanget och alla kommentarer för alltid? Det går inte att ångra.'
                  : 'Delete this event and all its comments forever? This cannot be undone.'
            );
            if (confirmed) onDelete(event.id);
          }}
          className="mb-3 min-h-11 w-full rounded-[8px] border border-berry/25 py-2.5 text-xs font-bold text-berry transition hover:bg-berry/10"
        >
          {lang === 'fa' ? 'حذف کامل رویداد' : lang === 'sv' ? 'Radera helt' : 'Delete permanently'}
        </button>
      ) : null}

      {canShareEvent ? <EventShareRow event={event} lang={lang} /> : null}

      {viewerIsAuthenticated && !event.isDemo && !isCancelled && !hasEnded && (
        <div className="mb-3 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={bookmarked}
            disabled={busyAction === 'bookmark'}
            onClick={() => void handleBookmark()}
            className={`btn-ghost min-h-11 px-3 py-1.5 text-[11px] ${
              bookmarked ? 'border-brand/40 bg-brand-wash text-brand' : ''
            }`}
          >
            {bookmarked
              ? lang === 'fa'
                ? 'ذخیره شد ★'
                : lang === 'sv'
                  ? 'Sparad ★'
                  : 'Saved ★'
              : lang === 'fa'
                ? 'ذخیره ایونت ☆'
                : lang === 'sv'
                  ? 'Spara evenemang ☆'
                  : 'Save event ☆'}
          </button>
          {event.hostId && !event.isHost && (
            <button
              type="button"
              aria-pressed={followingHost}
              disabled={busyAction === 'follow'}
              onClick={() => void handleFollowHost()}
              className={`btn-ghost min-h-11 px-3 py-1.5 text-[11px] ${
                followingHost ? 'border-forest/40 bg-forest/10 text-forest' : ''
              }`}
            >
              {followingHost
                ? lang === 'fa'
                  ? 'میزبان دنبال می‌شود ✓'
                  : lang === 'sv'
                    ? 'Följer värden ✓'
                    : 'Following host ✓'
                : lang === 'fa'
                  ? 'دنبال کردن میزبان +'
                  : lang === 'sv'
                    ? 'Följ värden +'
                    : 'Follow host +'}
            </button>
          )}
        </div>
      )}

      {actionError && (
        <p role="alert" className="mb-3 rounded-lg bg-berry/10 px-3 py-2 text-[11px] font-semibold text-berry">
          {actionError}
        </p>
      )}

      {!event.isHost && !isCancelled && (
        <div className="mb-3 flex flex-wrap gap-3 text-[11px] font-semibold">
          {event.hostId && onBlockHost && (
            <button
              type="button"
              onClick={() => {
                const confirmed = window.confirm(
                  lang === 'fa'
                    ? 'این میزبان بلاک شود؟ دیگر پروفایل یا رویدادهای او را نمی‌بینید.'
                    : lang === 'sv'
                      ? 'Blockera den här värden? Du ser inte längre profilen eller evenemangen.'
                      : 'Block this host? You will no longer see their profile or events.'
                );
                if (confirmed) onBlockHost(event.hostId!, true);
              }}
              className="group inline-flex min-h-11 items-center gap-1 text-ink/65 hover:text-berry"
            >
              <Ban className="icon-quiet h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'fa' ? 'بلاک میزبان' : lang === 'sv' ? 'Blockera värd' : 'Block host'}
            </button>
          )}
          {onReportEvent && (
            <button
              type="button"
              onClick={() => onReportEvent(event.id)}
              className="group inline-flex min-h-11 items-center gap-1 text-ink/65 hover:text-berry"
            >
              <Flag className="icon-quiet h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'fa'
                ? 'گزارش رویداد'
                : lang === 'sv'
                  ? 'Anmäl evenemang'
                  : 'Report event'}
            </button>
          )}
        </div>
      )}

      {/* Action button — a cancelled or ended event cannot be joined. */}
      {isCancelled ? (
        <p
          role="status"
          className="w-full rounded-xl border border-berry/20 bg-berry/10 px-4 py-3.5 text-center text-sm font-bold text-berry"
        >
          {lang === 'fa'
            ? 'این رویداد لغو شده است.'
            : lang === 'sv'
              ? 'Det här evenemanget är inställt.'
              : 'This event was cancelled.'}
        </p>
      ) : hasEnded ? (
        <p
          role="status"
          className="w-full rounded-xl bg-ink/5 px-4 py-3.5 text-center text-sm font-bold text-ink/60"
        >
          {lang === 'fa'
            ? 'این رویداد برگزار شده است.'
            : lang === 'sv'
              ? 'Det här evenemanget har redan ägt rum.'
              : 'This event has already taken place.'}
        </p>
      ) : event.isHost && viewerIsAuthenticated ? null : event.rsvpStatus === 'REJECTED' ? (
        <p
          role="status"
          className="w-full rounded-xl border border-berry/20 bg-berry/10 px-4 py-3.5 text-center text-sm font-bold text-berry"
        >
          {lang === 'fa'
            ? 'میزبان این درخواست را رد کرده است.'
            : lang === 'sv'
              ? 'Värden avslog din begäran.'
              : 'The host declined this request.'}
        </p>
      ) : waitlisted ? (
        <button
          type="button"
          disabled={busyAction === 'waitlist'}
          onClick={() => void handleWaitlist()}
          className="min-h-11 w-full rounded-xl border border-saffron/30 bg-saffron/10 px-4 py-3.5 text-sm font-bold text-saffron-ink disabled:opacity-60"
        >
          {lang === 'fa'
            ? 'در لیست انتظار هستید — خروج از لیست انتظار'
            : lang === 'sv'
              ? 'Du står på väntelistan — lämna väntelistan'
              : 'You are on the waitlist — leave waitlist'}
        </button>
      ) : canJoinWaitlist ? (
        <button
          type="button"
          disabled={busyAction === 'waitlist'}
          onClick={() => void handleWaitlist()}
          className="min-h-11 w-full rounded-xl border border-brand/30 bg-brand-wash px-4 py-3.5 text-sm font-bold text-brand disabled:opacity-60"
        >
          {lang === 'fa'
            ? 'ظرفیت تکمیل است — عضویت در لیست انتظار'
            : lang === 'sv'
              ? 'Fullbokat — gå med i väntelistan'
              : 'Event is full — join waitlist'}
        </button>
      ) : event.rsvpStatus === 'PENDING' ? (
        <button
          type="button"
          onClick={() => onToggleRsvp(event.id)}
          className="min-h-11 w-full rounded-xl border border-saffron/30 bg-saffron/10 px-4 py-3.5 text-sm font-bold text-saffron-ink"
        >
          {lang === 'fa'
            ? 'درخواست شما در انتظار تأیید میزبان است — لغو درخواست'
            : lang === 'sv'
              ? 'Din begäran väntar på värden — avbryt'
              : 'Your request is waiting for the host — cancel it'}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onToggleRsvp(event.id)}
          disabled={!event.isGoing && event.joinPolicy === 'INVITE_ONLY'}
          className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-bold transition duration-200 ${
            event.isGoing
              ? 'border border-forest bg-forest/15 text-forest'
              : event.joinPolicy === 'INVITE_ONLY'
                ? 'bg-ink/5 text-ink/50'
                : 'btn-primary text-ink shadow-lg shadow-ink/10'
          }`}
        >
          {event.isGoing ? (
            <>
              <Check className="w-4 h-4" />
              <span>{t.going}</span>
            </>
          ) : (
            <>
              {event.joinPolicy === 'INVITE_ONLY' ? (
                <Ticket className="w-4 h-4 opacity-50" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>
                {event.joinPolicy === 'INVITE_ONLY'
                  ? lang === 'fa'
                    ? 'فقط با دعوت'
                    : lang === 'sv'
                      ? 'Endast inbjudan'
                      : 'Invite only'
                  : event.joinPolicy === 'APPROVAL'
                    ? lang === 'fa'
                      ? 'درخواست پیوستن'
                      : lang === 'sv'
                        ? 'Begär plats'
                        : 'Request to join'
                    : t.join}
              </span>
            </>
          )}
        </button>
      )}
    </>
  );
};
