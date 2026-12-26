'use client';

import React from 'react';
import Image from 'next/image';
import { X, Calendar, MapPin, Send, CalendarX } from '@/components/icons';
import { User, EventItem } from '@/lib/types';
import { categoryLabel, DICTIONARY, Language } from '@/lib/i18n';
import { canOptimizeImage, eventImageSrc } from '@/lib/images';
import { formatEventDate } from '@/lib/time';
import { formatLocation } from '@/lib/location';
import { selectInvitableEvents } from '@/lib/invites';
import { Modal } from '@/components/ui/Modal';
import { DemoBadge } from '@/components/app/DemoData';

interface InviteToEventModalProps {
  user: User | null;
  events: EventItem[];
  /** Needed because feed cards do not carry `isHost`; the id identifies the host. */
  currentUserId: string;
  onClose: () => void;
  onSendInvite: (userId: string, eventId: string) => void;
  lang: Language;
}

const COPY: Record<
  Language,
  {
    label: string;
    heading: (name: string) => string;
    intro: string;
    empty: string;
    emptyHint: string;
    invite: string;
    close: string;
  }
> = {
  fa: {
    label: 'دعوت به ایونت',
    heading: (name) => `دعوت ${name} به ایونت`,
    intro: 'یکی از رویدادهای پیش‌روی خودت را برای رفتن با هم انتخاب کن:',
    empty: 'رویداد پیش‌رویی برای دعوت وجود ندارد.',
    emptyHint: 'اول یک رویداد بساز یا به یکی بپیوند، سپس دوباره تلاش کن.',
    invite: 'ارسال',
    close: 'بستن',
  },
  sv: {
    label: 'Bjud in till evenemang',
    heading: (name) => `Bjud in ${name} till ett evenemang`,
    intro: 'Välj ett av dina kommande evenemang att gå på tillsammans:',
    empty: 'Du har inget kommande evenemang att bjuda till.',
    emptyHint: 'Skapa ett evenemang eller gå med i ett först, och försök sedan igen.',
    invite: 'Bjud in',
    close: 'Stäng',
  },
  en: {
    label: 'Invite to event',
    heading: (name) => `Invite ${name} to an event`,
    intro: 'Choose one of your upcoming events to attend together:',
    empty: 'You have no upcoming event to invite to.',
    emptyHint: 'Host an event or join one first, then try again.',
    invite: 'Invite',
    close: 'Close',
  },
};

/** Decorative 64px cover beside the event title; falls back to the local placeholder. */
function InviteCover({ event }: { event: EventItem }) {
  const src = eventImageSrc(event.imageUrl);
  return (
    <Image
      src={src}
      unoptimized={!canOptimizeImage(src)}
      alt=""
      width={64}
      height={64}
      sizes="64px"
      className="w-16 h-16 rounded-lg object-cover shrink-0"
    />
  );
}

export const InviteToEventModal: React.FC<InviteToEventModalProps> = ({
  user,
  events,
  currentUserId,
  onClose,
  onSendInvite,
  lang,
}) => {
  if (!user) return null;
  const t = DICTIONARY[lang];
  const copy = COPY[lang];
  const invitable = selectInvitableEvents(events, currentUserId);

  return (
    <Modal
      open={!!user}
      onClose={onClose}
      label={copy.label}
      panelClassName="max-w-lg max-h-[85vh] overflow-y-auto animate-scale-up"
    >
      <div className="flex items-center justify-between p-5 border-b border-line">
        <div>
          <h3 className="text-base font-bold text-ink">{copy.heading(user.name)}</h3>
          <p className="text-xs text-ink/70 mt-0.5">{copy.intro}</p>
        </div>
        <button
          onClick={onClose}
          aria-label={copy.close}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/5 text-ink/75 transition hover:bg-ink/10 hover:text-ink"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 flex flex-col gap-3">
        {invitable.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-ink/20 bg-raised px-6 py-10 text-center">
            <CalendarX className="h-7 w-7 opacity-60" aria-hidden="true" />
            <p className="text-xs font-semibold text-ink/75">{copy.empty}</p>
            <p className="text-[11px] leading-5 text-ink/60">{copy.emptyHint}</p>
          </div>
        ) : (
          invitable.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center gap-3.5 p-3 rounded-xl bg-raised border border-line hover:border-saffron/40 transition group"
            >
              <InviteCover event={ev} />
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-bold text-brand block mb-0.5">
                  {categoryLabel(ev.category, lang)}
                </span>
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-ink truncate group-hover:text-brand transition">
                  <span className="truncate">{ev.title}</span>
                  {ev.isDemo && <DemoBadge lang={lang} />}
                </h4>
                <div className="flex items-center gap-1.5 text-xs text-ink/70 mt-1">
                  <Calendar className="h-3.5 w-3.5" />
                  <span className="truncate">{formatEventDate(ev.startsAt, lang)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-ink/70 mt-0.5">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>
                    {[
                      formatLocation(undefined, ev.city, lang),
                      ev.priceSEK === 0 ? t.free : `${ev.priceSEK} kr`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  onSendInvite(user.id, ev.id);
                  onClose();
                }}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-saffron px-3.5 py-2 text-xs font-bold text-ink transition hover:bg-saffron-light"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{copy.invite}</span>
              </button>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
};
