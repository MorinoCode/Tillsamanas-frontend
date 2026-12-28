'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { api } from '@/lib/api';
import { avatarImage } from '@/lib/images';
import { EventAttendee, EventAttendeeContext, EventItem, User } from '@/lib/types';
import { Language, interestLabel } from '@/lib/i18n';
import { RemoveGuestForm } from './RemoveGuestForm';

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

const AttendeeContextCard: React.FC<{
  attendee: EventAttendee;
  lang: Language;
  locale: string;
}> = ({ attendee, lang, locale }) => {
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
      {context.bio ? <p className="mt-1 text-ink/65">“{context.bio}”</p> : null}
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

interface AttendeeDecisionPanelProps {
  event: EventItem;
  canDecide: boolean;
  lang: Language;
  onOpenUser?: (user: User) => void;
  onDecideAttendee?: (
    eventId: string,
    userId: string,
    approve: boolean,
    reason?: string
  ) => Promise<boolean>;
  onRemoveAttendee?: (eventId: string, userId: string, reason?: string) => Promise<boolean>;
}

export const AttendeeDecisionPanel: React.FC<AttendeeDecisionPanelProps> = ({
  event,
  canDecide,
  lang,
  onOpenUser,
  onDecideAttendee,
  onRemoveAttendee,
}) => {
  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>({});
  const [deciding, setDeciding] = useState<Record<string, 'approve' | 'decline' | undefined>>({});
  const [checkedInOverrides, setCheckedInOverrides] = useState<Record<string, boolean>>({});
  const [checkingIn, setCheckingIn] = useState<Record<string, boolean>>({});
  const [checkInError, setCheckInError] = useState<string | null>(null);

  if (!event.attendees) return null;

  const decisionKey = (attendeeId: string) => `${event.id}:${attendeeId}`;

  const toggleCheckIn = async (attendeeId: string, currentlyCheckedIn: boolean) => {
    const key = decisionKey(attendeeId);
    if (checkingIn[key]) return;
    setCheckInError(null);
    setCheckingIn((prev) => ({ ...prev, [key]: true }));
    try {
      const result = await api.checkInAttendee(event.id, attendeeId, !currentlyCheckedIn);
      if (result.success) {
        setCheckedInOverrides((prev) => ({ ...prev, [key]: Boolean(result.checkedIn) }));
      } else {
        setCheckInError(
          lang === 'fa'
            ? 'ثبت حضور انجام نشد. دوباره تلاش کنید.'
            : lang === 'sv'
              ? 'Kunde inte uppdatera incheckningen. Försök igen.'
              : 'Could not update check-in. Please try again.'
        );
      }
    } catch {
      setCheckInError(
        lang === 'fa'
          ? 'خطا در اتصال هنگام ثبت حضور.'
          : lang === 'sv'
            ? 'Anslutningsfel vid incheckning.'
            : 'Network error while updating check-in.'
      );
    } finally {
      setCheckingIn((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const locale = lang === 'fa' ? 'fa-IR' : lang === 'sv' ? 'sv-SE' : 'en-GB';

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
    if (saved) {
      setDecisionReasons((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const approvedGuestCount = event.attendees.filter((a) => a.status === 'APPROVED').length;
  const pendingGuestCount = event.attendees.filter((a) => a.status === 'PENDING').length;
  const declinedGuestCount = event.attendees.filter((a) => a.status === 'REJECTED').length;

  return (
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
      {checkInError && (
        <p role="alert" className="mt-2 rounded-lg bg-berry/10 px-2.5 py-1.5 text-[11px] font-semibold text-berry">
          {checkInError}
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
                    {...avatarImage(attendee.avatarUrl)}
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
                {attendee.status === 'APPROVED' && !attendee.deleted && (() => {
                  const key = decisionKey(attendee.id);
                  const isChecked = checkedInOverrides[key] ?? Boolean(attendee.checkedInAt);
                  return (
                    <button
                      type="button"
                      disabled={Boolean(checkingIn[key])}
                      aria-pressed={isChecked}
                      onClick={() => {
                        void toggleCheckIn(attendee.id, isChecked);
                      }}
                      className={`min-h-11 shrink-0 rounded-md px-3 py-1.5 text-[11px] font-bold transition disabled:cursor-wait disabled:opacity-60 ${
                        isChecked
                          ? 'bg-forest text-white'
                          : 'border border-line bg-surface text-ink/70 hover:border-forest hover:text-forest'
                      }`}
                    >
                      {isChecked
                        ? lang === 'fa'
                          ? 'حاضر ✓'
                          : lang === 'sv'
                            ? 'Incheckad ✓'
                            : 'Checked in ✓'
                        : lang === 'fa'
                          ? 'ثبت حضور'
                          : lang === 'sv'
                            ? 'Checka in'
                            : 'Check in'}
                    </button>
                  );
                })()}
              </div>
              {attendee.status === 'APPROVED' && !attendee.deleted && canDecide && onRemoveAttendee && (
                <RemoveGuestForm
                  lang={lang}
                  guestName={attendee.name}
                  onRemove={(reason) => onRemoveAttendee(event.id, attendee.id, reason)}
                />
              )}
              {attendee.status === 'PENDING' && (
                <AttendeeContextCard attendee={attendee} lang={lang} locale={locale} />
              )}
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
  );
};
