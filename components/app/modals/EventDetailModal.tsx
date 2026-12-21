'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  X,
  Calendar,
  MapPin,
  Users,
  Ticket,
  Check,
  Pencil,
  Trash2,
  Download,
  Flag,
  Ban,
  AlertTriangle,
} from 'lucide-react';
import { EventItem, EventAttendee, EventAttendeeContext } from '@/lib/types';
import { categoryLabel, DICTIONARY, Language, interestLabel } from '@/lib/i18n';
import { formatEventDate, hasEventEnded, isEventLive } from '@/lib/time';
import { canOptimizeImage } from '@/lib/images';
import { formatLocation } from '@/lib/location';
import { Modal } from '@/components/ui/Modal';
import { DemoDataBanner } from '@/components/app/DemoData';
import { api } from '@/lib/api';

interface EventDetailModalProps {
  event: EventItem | null;
  onClose: () => void;
  onToggleRsvp: (eventId: string) => void;
  onEdit?: (event: EventItem) => void;
  onCancel?: (eventId: string) => void;
  onOpenUser?: (user: import('@/lib/types').User) => void;
  onBlockHost?: (hostId: string, blocked: boolean) => void;
  onReportEvent?: (eventId: string) => void;
  onDecideAttendee?: (
    eventId: string,
    userId: string,
    approve: boolean,
    reason?: string
  ) => Promise<boolean>;
  /** Private address and details belong to signed-in viewers only. */
  viewerIsAuthenticated: boolean;
  lang: Language;
  /** Offline/rate notice, inside the dialog so its retry stays focusable. */
  notice?: React.ReactNode;
}

/** Host-only attendance facts for one pending request, in one place. */
const AttendanceHistory: React.FC<{
  attendance: EventAttendeeContext['attendance'];
  label: (fa: string, sv: string, en: string) => string;
  locale: string;
}> = ({ attendance, label, locale }) => {
  if (!attendance) return null;
  const { joined, cancelled, lateCancelled, recent } = attendance;
  if (joined + cancelled === 0) {
    return (
      <p>
        {label(
          'سابقهٔ حضور: هنوز ثبت نشده',
          'Tidigare historik: ingen ännu',
          'Past attendance: none yet'
        )}
      </p>
    );
  }
  return (
    <p>
      {label('سابقهٔ حضور', 'Tidigare historik', 'Past attendance')}:{' '}
      {label(
        `عضویت ${joined} · لغو ${cancelled}`,
        `Deltagit ${joined} · Avbokat ${cancelled}`,
        `Joined ${joined} · Cancelled ${cancelled}`
      )}
      {lateCancelled > 0
        ? label(` (${lateCancelled} دیرهنگام)`, ` (${lateCancelled} sent)`, ` (${lateCancelled} late)`)
        : ''}
      {recent.slice(0, 1).map((cancellation) => (
        <React.Fragment key={`${cancellation.startsAt}-${cancellation.createdAt}`}>
          {` · ${label('لغو در', 'Lämnade', 'Left')} `}
          {new Date(cancellation.createdAt).toLocaleString(locale, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
          {` · ${label('تاریخ ایونت', 'Evenemangsdatum', 'Event date')} `}
          {new Date(cancellation.startsAt).toLocaleDateString(locale, {
            month: 'short',
            day: 'numeric',
          })}
        </React.Fragment>
      ))}
    </p>
  );
};

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  onClose,
  onToggleRsvp,
  onEdit,
  onCancel,
  onOpenUser,
  onBlockHost,
  onReportEvent,
  onDecideAttendee,
  viewerIsAuthenticated,
  lang,
  notice,
}) => {
  const [calendarBusy, setCalendarBusy] = useState(false);
  const [calendarError, setCalendarError] = useState(false);
  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>({});
  const [deciding, setDeciding] = useState<Record<string, 'approve' | 'decline' | undefined>>({});
  if (!event) return null;
  const t = DICTIONARY[lang];
  const locale = lang === 'fa' ? 'fa-IR' : lang === 'sv' ? 'sv-SE' : 'en-GB';
  const decisionKey = (attendeeId: string) => `${event.id}:${attendeeId}`;
  const decide = async (attendeeId: string, approve: boolean) => {
    const key = decisionKey(attendeeId);
    if (deciding[key]) return;
    const reason = decisionReasons[key]?.trim();
    setDeciding((prev) => ({ ...prev, [key]: approve ? 'approve' : 'decline' }));
    let saved = false;
    try {
      saved = Boolean(await onDecideAttendee?.(event.id, attendeeId, approve, reason || undefined));
    } finally {
      setDeciding((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    // Keep the typed explanation on failure so the host can retry without
    // retyping it. Only a successful decision clears the field.
    if (saved) {
      setDecisionReasons((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };
  const renderContext = (attendee: EventAttendee) => {
    const context = attendee.context;
    if (!context) return null;
    const memberSince = new Date(context.memberSince).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
    });
    const label = (fa: string, sv: string, en: string) =>
      lang === 'fa' ? fa : lang === 'sv' ? sv : en;
    const listFormat = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' });
    const hiddenShared = Math.max(0, context.sharedEventCount - context.sharedEvents.length);
    const hosted = label(
      `میزبانی: ${context.hostedEventCount} ایونت`,
      `Värd: ${context.hostedEventCount} evenemang`,
      `Hosted: ${context.hostedEventCount} ${context.hostedEventCount === 1 ? 'event' : 'events'}`
    );
    const approvedRsvps = label(
      `RSVP تأییدشدهٔ فعلی: ${context.approvedRsvpCount}`,
      `Aktuella godkända RSVP: ${context.approvedRsvpCount}`,
      `Current approved ${context.approvedRsvpCount === 1 ? 'RSVP' : 'RSVPs'}: ${context.approvedRsvpCount}`
    );
    return (
      <div className="mt-2 rounded-lg bg-surface px-2.5 py-2 text-[11px] leading-5 text-ink/70">
        <p className="font-bold text-ink/80">
          {label('زمینه تصمیم', 'Beslutsunderlag', 'Decision context')}
        </p>
        <p>
          {context.city || label('شهر نامشخص', 'Okänd stad', 'City unknown')}
          {' · '}
          {label('عضو از', 'Medlem sedan', 'Member since')} {memberSince}
        </p>
        <p>
          {hosted}
          {' · '}
          {approvedRsvps}
        </p>
        <AttendanceHistory attendance={context.attendance} label={label} locale={locale} />
        {context.bio ? (
          <p className="mt-1 text-ink/65">“{context.bio}”</p>
        ) : null}
        {context.interests.length > 0 ? (
          <p>
            {label('علاقه‌ها', 'Intressen', 'Interests')}:{' '}
            {context.interests.map((interest) => interestLabel(interest, lang)).join(' · ')}
          </p>
        ) : null}
        {context.languages.length > 0 ? (
          <p>
            {label('زبان‌ها', 'Språk', 'Languages')}: {context.languages.join(' · ')}
          </p>
        ) : null}
        {context.sharedEvents.length > 0 ? (
          <p>
            {label('ایونت‌های مشترک فعلی', 'Aktuella gemensamma evenemang', 'Shared current events')}:{' '}
            {listFormat.format(
              context.sharedEvents.map(
                (shared) =>
                  `${shared.title} (${new Date(shared.startsAt).toLocaleDateString(locale, {
                    month: 'short',
                    day: 'numeric',
                  })})`
              )
            )}
          </p>
        ) : null}
        {hiddenShared > 0 ? (
          <p className="text-ink/55">
            {label(
              `و ${hiddenShared} ایونت مشترک دیگر`,
              `och ${hiddenShared} fler gemensamma evenemang`,
              `and ${hiddenShared} more shared ${hiddenShared === 1 ? 'event' : 'events'}`
            )}
          </p>
        ) : null}
      </div>
    );
  };
  const hasEnded = hasEventEnded(event);
  const isCancelled = Boolean(event.cancelledAt);
  // Host controls require both the server's host flag and a signed-in viewer.
  // This stops a stale or crafted `isHost` card from exposing the guest list
  // and approve/decline controls to a guest after logout.
  const canManage = Boolean(viewerIsAuthenticated && event.isHost && onDecideAttendee);
  const canDecide = Boolean(canManage && !isCancelled && !hasEnded);
  const approvedGuestCount = event.attendees?.filter((attendee) => attendee.status === 'APPROVED').length ?? 0;
  const pendingGuestCount = event.attendees?.filter((attendee) => attendee.status === 'PENDING').length ?? 0;
  const declinedGuestCount = event.attendees?.filter((attendee) => attendee.status === 'REJECTED').length ?? 0;
  const isLive = !isCancelled && isEventLive(event);
  const liveLabel = lang === 'fa' ? 'در حال برگزاری' : lang === 'sv' ? 'Pågår' : 'Happening now';
  const handleCalendar = async () => {
    setCalendarBusy(true);
    setCalendarError(false);
    try {
      const file = await api.downloadEventCalendar(event.id);
      if (!file) {
        setCalendarError(true);
        return;
      }
      const url = URL.createObjectURL(file.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setCalendarError(true);
    } finally {
      setCalendarBusy(false);
    }
  };

  return (
    <Modal
      open={!!event}
      onClose={onClose}
      labelledBy="event-detail-title"
      panelClassName="max-w-lg max-h-[90vh] overflow-y-auto animate-scale-up"
    >
        {notice}
        {/* Banner Image */}
        <div className="relative h-56 w-full bg-ink/10">
          <Image
            src={event.imageUrl}
            unoptimized={!canOptimizeImage(event.imageUrl)}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, 512px"
            className="object-cover rounded-t-2xl"
          />
          <button
            onClick={onClose}
            aria-label={lang === 'fa' ? 'بستن' : lang === 'sv' ? 'Stäng' : 'Close'}
            className="absolute top-4 end-4 flex h-11 w-11 items-center justify-center rounded-full bg-ink/50 text-paper/85 backdrop-blur-md transition hover:text-paper"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="stamp absolute bottom-4 start-4 border-ink/15 bg-paper/95 text-ink">
            {categoryLabel(event.category, lang)}
          </span>
        </div>

        {/* Content */}
        <div className="p-6">
          {isCancelled && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-berry/25 bg-berry/10 p-3 text-xs leading-6 text-berry"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'fa'
                  ? 'میزبان این رویداد را لغو کرده است. این دورهمی برگزار نمی‌شود.'
                  : lang === 'sv'
                    ? 'Värden har ställt in evenemanget. Det äger inte rum.'
                    : 'The host cancelled this event. It will not take place.'}
                {event.cancelledReason ? (
                  <span className="mt-1 block font-semibold">{event.cancelledReason}</span>
                ) : null}
              </span>
            </div>
          )}
          <h2 id="event-detail-title" className="text-xl font-bold text-ink mb-1">{event.title}</h2>
          {event.persianTitle && (
            <p className="text-sm text-ink/70 mb-4">{event.persianTitle}</p>
          )}
          {event.isDemo && <DemoDataBanner lang={lang} events={[event]} />}

          <div className="flex flex-col gap-2.5 py-4 border-y border-line my-4">
            <div className="flex items-center gap-2.5 text-sm text-ink/80">
              <Calendar className="w-4 h-4 text-brand" />
              <span>{formatEventDate(event.startsAt, lang)}</span>
              {isLive && (
                <span className="rounded bg-brand-wash px-1.5 py-0.5 text-[10px] font-bold text-brand-deep">
                  {liveLabel}
                </span>
              )}
            </div>
            {event.endsAt && (
              <p className="ps-6 text-xs leading-5 text-ink/65">
                {lang === 'fa' ? 'پایان: ' : lang === 'sv' ? 'Slutar: ' : 'Ends: '}
                {formatEventDate(event.endsAt, lang)}
              </p>
            )}
            <div className="flex items-center gap-2.5 text-sm text-ink/80">
              <MapPin className="w-4 h-4 text-brand" />
              <span>{formatLocation(event.venue, event.city, lang)}</span>
            </div>
            {viewerIsAuthenticated && event.privateVenue && (
              <div className="rounded-lg border border-saffron/25 bg-saffron/10 px-3 py-2 text-xs leading-5 text-ink/80">
                <strong>{lang === 'fa' ? 'آدرس دقیق: ' : lang === 'sv' ? 'Exakt adress: ' : 'Exact address: '}</strong>
                {event.privateVenue}
                <span className="mt-0.5 block text-[10px] text-ink/60">
                  {lang === 'fa'
                    ? 'فقط میزبان و مهمانان تأییدشده این را می‌بینند.'
                    : lang === 'sv'
                      ? 'Endast värden och godkända gäster ser detta.'
                      : 'Only the host and approved guests see this.'}
                </span>
              </div>
            )}
            {event.hostName && (
              <div className="flex items-center gap-2.5 text-sm text-ink/80">
                <Users className="w-4 h-4 text-brand" />
                <span>
                  {t.host}: <strong className="text-ink">{event.hostName}</strong>
                  {event.hostDeleted && (
                    <span className="ms-1.5 text-[11px] text-ink/60">
                      ({lang === 'fa' ? 'عضو حذف‌شده' : lang === 'sv' ? 'tidigare medlem' : 'former member'})
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>

          <p className="text-sm text-ink/75 leading-relaxed mb-6">{event.description}</p>
          {viewerIsAuthenticated && event.privateDetails && (
            <div className="mb-6 rounded-xl border border-line bg-raised p-3 text-xs leading-6 text-ink/75">
              <strong className="block text-ink">
                {lang === 'fa' ? 'جزئیات خصوصی' : lang === 'sv' ? 'Privata detaljer' : 'Private details'}
              </strong>
              {event.privateDetails}
            </div>
          )}

          <button
            type="button"
            onClick={handleCalendar}
            disabled={calendarBusy}
            className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-brand hover:underline disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'fa'
              ? 'افزودن به تقویم (ICS)'
              : lang === 'sv'
                ? 'Lägg till i kalendern (ICS)'
                : 'Add to calendar (ICS)'}
          </button>
          {calendarError && (
            <p role="alert" className="mb-6 text-xs text-berry">
              {lang === 'fa'
                ? 'دریافت فایل تقویم ناموفق بود. دوباره تلاش کنید.'
                : lang === 'sv'
                  ? 'Kunde inte hämta kalenderfilen. Försök igen.'
                  : 'Could not download the calendar file. Please try again.'}
            </p>
          )}

          {canManage && event.attendees && (
            <section className="mb-6 rounded-xl border border-line bg-raised p-4">
              <h3 className="text-xs font-bold text-ink">
                {lang === 'fa'
                  ? 'مهمان‌های تأییدشده'
                  : lang === 'sv'
                    ? 'Godkända gäster'
                    : 'Approved guests'}{' '}
                ({approvedGuestCount})
              </h3>
              {pendingGuestCount > 0 && (
                <p className="mt-1 text-[10px] font-semibold text-saffron-ink">
                  {lang === 'fa'
                    ? `${pendingGuestCount} درخواست در انتظار تأیید`
                    : lang === 'sv'
                      ? `${pendingGuestCount} begäran väntar`
                      : `${pendingGuestCount} ${pendingGuestCount === 1 ? 'request' : 'requests'} waiting`}
                </p>
              )}
              {declinedGuestCount > 0 && (
                <p className="mt-1 text-[10px] font-semibold text-berry">
                  {lang === 'fa'
                    ? `${declinedGuestCount} درخواست رد شده`
                    : lang === 'sv'
                      ? `${declinedGuestCount} avslagen begäran`
                      : `${declinedGuestCount} declined ${declinedGuestCount === 1 ? 'request' : 'requests'}`}
                </p>
              )}
              {event.attendees.length === 0 ? (
                <p className="mt-2 text-[11px] text-ink/65">
                  {lang === 'fa'
                    ? 'هنوز کسی غیر از شما نپیوسته است.'
                    : lang === 'sv'
                      ? 'Ingen annan har anslutit än.'
                      : 'Nobody else has joined yet.'}
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {event.attendees.map((attendee) => (
                    <li
                      key={attendee.id}
                      className={
                        attendee.status === 'PENDING'
                          ? 'rounded-lg border border-line/70 bg-paper/45 p-2'
                          : 'rounded-lg bg-paper/45 p-2'
                      }
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={attendee.deleted || !onOpenUser}
                          onClick={() =>
                            onOpenUser?.({
                              id: attendee.id,
                              name: attendee.name,
                              age: attendee.age,
                              city: attendee.context?.city || '',
                              avatarUrl: attendee.avatarUrl,
                              bio: attendee.context?.bio || '',
                              interests: attendee.context?.interests || [],
                              languages: attendee.context?.languages || [],
                              isVerified: attendee.isVerified,
                            })
                          }
                          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 text-start text-xs text-ink/80 transition hover:bg-surface disabled:opacity-60"
                        >
                          <Image
                            src={attendee.avatarUrl || '/assets/images/avatar-placeholder.png'}
                            alt=""
                            width={28}
                            height={28}
                            sizes="28px"
                            className="h-7 w-7 rounded-full border border-line object-cover"
                          />
                          <span className="font-semibold">
                            {attendee.deleted
                              ? lang === 'fa'
                                ? 'عضو حذف‌شده'
                                : lang === 'sv'
                                  ? 'tidigare medlem'
                                  : 'Former member'
                              : attendee.name}
                          </span>
                          {attendee.status === 'PENDING' && (
                            <span className="rounded bg-saffron/15 px-1.5 py-0.5 text-[9px] font-bold text-saffron-ink">
                              {lang === 'fa' ? 'در انتظار' : lang === 'sv' ? 'Väntar' : 'Pending'}
                            </span>
                          )}
                          {attendee.status === 'APPROVED' && (
                            <span className="rounded bg-forest/15 px-1.5 py-0.5 text-[9px] font-bold text-forest">
                              {lang === 'fa' ? 'تأییدشده' : lang === 'sv' ? 'Godkänd' : 'Confirmed'}
                            </span>
                          )}
                          {attendee.status === 'REJECTED' && (
                            <span className="rounded bg-berry/10 px-1.5 py-0.5 text-[9px] font-bold text-berry">
                              {lang === 'fa' ? 'ردشده' : lang === 'sv' ? 'Avslagen' : 'Declined'}
                            </span>
                          )}
                        </button>
                      </div>
                      {attendee.status === 'PENDING' && renderContext(attendee)}
                      {attendee.status !== 'PENDING' && attendee.decisionReason ? (
                        <p className="mt-1 text-[10px] leading-4 text-ink/60">
                          {lang === 'fa'
                            ? 'دلیل میزبان'
                            : lang === 'sv'
                              ? 'Värdens anledning'
                              : 'Host reason'}
                          : {attendee.decisionReason}
                        </p>
                      ) : null}
                      {attendee.status === 'PENDING' && onDecideAttendee && canDecide && (
                        <div className="mt-2 flex flex-col gap-1.5">
                          <input
                            type="text"
                            value={decisionReasons[decisionKey(attendee.id)] || ''}
                            maxLength={500}
                            disabled={Boolean(deciding[decisionKey(attendee.id)])}
                            onChange={(changeEvent) =>
                              setDecisionReasons((prev) => ({
                                ...prev,
                                [decisionKey(attendee.id)]: changeEvent.target.value,
                              }))
                            }
                            placeholder={
                              lang === 'fa'
                                ? 'دلیل (اختیاری، برای مهمان ارسال می‌شود)'
                                : lang === 'sv'
                                  ? 'Anledning (valfritt, skickas till gästen)'
                                  : 'Reason (optional, shared with the guest)'
                            }
                            aria-label={
                              lang === 'fa'
                                ? 'دلیل تصمیم برای مهمان'
                                : lang === 'sv'
                                  ? 'Anledning till gästen'
                                  : 'Reason for the guest'
                            }
                            className="w-full rounded-md border border-line bg-paper px-2.5 py-2 text-xs text-ink placeholder:text-ink/40 focus:border-brand focus:outline-none"
                          />
                          <span className="flex gap-1">
                            <button
                              type="button"
                              disabled={Boolean(deciding[decisionKey(attendee.id)])}
                              onClick={() => void decide(attendee.id, true)}
                              className="min-h-[34px] rounded-md bg-forest/15 px-3 py-1.5 text-[11px] font-bold text-forest disabled:cursor-wait disabled:opacity-60"
                            >
                              {deciding[decisionKey(attendee.id)] === 'approve'
                                ? lang === 'fa'
                                  ? 'در حال تأیید…'
                                  : lang === 'sv'
                                    ? 'Godkänner…'
                                    : 'Approving…'
                                : lang === 'fa'
                                  ? 'تأیید'
                                  : lang === 'sv'
                                    ? 'Godkänn'
                                    : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(deciding[decisionKey(attendee.id)])}
                              onClick={() => void decide(attendee.id, false)}
                              className="min-h-[34px] rounded-md bg-berry/10 px-3 py-1.5 text-[11px] font-bold text-berry disabled:cursor-wait disabled:opacity-60"
                            >
                              {deciding[decisionKey(attendee.id)] === 'decline'
                                ? lang === 'fa'
                                  ? 'در حال رد…'
                                  : lang === 'sv'
                                    ? 'Avslår…'
                                    : 'Declining…'
                                : lang === 'fa'
                                  ? 'رد'
                                  : lang === 'sv'
                                    ? 'Avslå'
                                    : 'Decline'}
                            </button>
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Stats Bar */}
          <div className="grid grid-cols-2 gap-3 p-3.5 bg-raised rounded-xl mb-6">
            <div>
              <span className="text-xs text-ink/70 block mb-0.5">{t.price}</span>
              <span className="text-base font-bold text-saffron-ink">
                {event.priceSEK === 0 ? t.free : `${event.priceSEK} kr`}
              </span>
            </div>
            <div>
              <span className="text-xs text-ink/70 block mb-0.5">
                {lang === 'fa' ? 'شرکت‌کنندگان' : lang === 'sv' ? 'Deltagare' : 'Attending'}
              </span>
              <span className="text-base font-bold text-forest">
                {event.attendeeCount}{' '}
                {lang === 'fa' ? 'نفر' : lang === 'sv' ? 'deltagare' : 'attending'}
              </span>
              {event.spotsLeft != null && (
                <span className="mt-0.5 block text-[10px] text-ink/60">
                  {lang === 'fa' ? `ظرفیت: ${event.spotsLeft}` : lang === 'sv' ? `Platser: ${event.spotsLeft}` : `Capacity: ${event.spotsLeft}`}
                </span>
              )}
            </div>
          </div>

          {canManage && !isCancelled && !hasEnded ? (
            <div className="mb-3 flex gap-2">
              <button
                type="button"
                onClick={() => onEdit?.(event)}
                className="btn-ghost flex-1 py-2.5 text-xs"
              >
                <Pencil className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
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
                className="flex flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-berry/25 bg-berry/10 py-2.5 text-xs font-bold text-berry transition hover:bg-berry/15"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'fa' ? 'لغو رویداد' : lang === 'sv' ? 'Ställ in' : 'Cancel event'}
              </button>
            </div>
          ) : null}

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
                  className="inline-flex items-center gap-1 text-ink/65 hover:text-berry"
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  {lang === 'fa'
                    ? 'بلاک میزبان'
                    : lang === 'sv'
                      ? 'Blockera värd'
                      : 'Block host'}
                </button>
              )}
              {onReportEvent && (
                <button
                  type="button"
                  onClick={() => onReportEvent(event.id)}
                  className="inline-flex items-center gap-1 text-ink/65 hover:text-berry"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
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
          ) : event.rsvpStatus === 'REJECTED' ? (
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
          ) : event.rsvpStatus === 'PENDING' ? (
            <button
              type="button"
              onClick={() => onToggleRsvp(event.id)}
              className="w-full rounded-xl border border-saffron/30 bg-saffron/10 px-4 py-3.5 text-sm font-bold text-saffron-ink"
            >
              {lang === 'fa'
                ? 'درخواست شما در انتظار تأیید میزبان است — لغو درخواست'
                : lang === 'sv'
                  ? 'Din begäran väntar på värden — avbryt'
                  : 'Your request is waiting for the host — cancel it'}
            </button>
          ) : (
            <button
              onClick={() => onToggleRsvp(event.id)}
              disabled={event.joinPolicy === 'INVITE_ONLY'}
              className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition duration-200 ${
                event.isGoing
                  ? 'bg-forest/15 border border-forest text-forest'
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
                  <Ticket className="w-4 h-4" />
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
        </div>
    </Modal>
  );
};
