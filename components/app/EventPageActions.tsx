'use client';

import { Ticket } from '@/components/icons';
import { EventCalendarButton } from '@/components/app/EventCalendarButton';
import { useApp } from '@/context/AppContext';
import { DICTIONARY, type Language } from '@/lib/i18n';
import type { EventItem } from '@/lib/types';

const ACTION_COPY: Record<Language, { request: string; approvalNote: string }> = {
  fa: {
    request: 'درخواست شرکت',
    approvalNote: 'میزبان درخواست شما را بررسی و تأیید می‌کند.',
  },
  sv: {
    request: 'Begär att få delta',
    approvalNote: 'Värden granskar och godkänner din förfrågan.',
  },
  en: {
    request: 'Request to join',
    approvalNote: 'The host reviews and approves your request.',
  },
};

/**
 * Actions on a public event detail page: the join call to action opens the
 * same detail modal the list cards use, and the calendar action downloads the
 * event ICS file directly for guests and members in all three languages.
 */
export function EventPageActions({ event, lang }: { event: EventItem; lang: Language }) {
  const { openEventDetail, getSessionEpoch } = useApp();
  const copy = ACTION_COPY[lang];
  const t = DICTIONARY[lang];
  const approval = event.joinPolicy === 'APPROVAL';
  const label = event.isGoing ? t.going : approval ? copy.request : t.join;

  return (
    <div className="mt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => openEventDetail(event)}
          className="btn-primary min-h-12 justify-center px-6 text-sm"
        >
          <Ticket className="h-4 w-4" aria-hidden="true" />
          <span>{label}</span>
        </button>
        {approval ? <p className="text-xs leading-6 text-ink/65">{copy.approvalNote}</p> : null}
      </div>
      <EventCalendarButton
        eventId={event.id}
        lang={lang}
        className="mt-3"
        getSessionEpoch={getSessionEpoch}
      />
    </div>
  );
}
