'use client';

import React from 'react';
import Image from 'next/image';
import { Calendar, Check, MapPin, Ticket, Users } from 'lucide-react';
import { EventItem } from '@/lib/types';
import { categoryLabel, DICTIONARY, Language } from '@/lib/i18n';
import { canOptimizeImage } from '@/lib/images';
import { formatEventDate, hasEventEnded, isEventLive } from '@/lib/time';
import { formatLocation } from '@/lib/location';
import { DemoBadge } from './DemoData';

export type EventCardVariant = 'featured' | 'list';

interface EventCardProps {
  event: EventItem;
  lang: Language;
  variant?: EventCardVariant;
  onToggleRsvp?: (eventId: string) => void;
  onOpenDetails?: (event: EventItem) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  lang,
  variant = 'featured',
  onToggleRsvp,
  onOpenDetails,
}) => {
  const t = DICTIONARY[lang];
  const isFree = event.priceSEK === 0;
  const priceLabel = isFree ? t.free : `${event.priceSEK} kr`;
  const isGoing = !!event.isGoing;
  // A finished event is history: the archive must not offer a join control.
  const hasEnded = hasEventEnded(event);
  const isCancelled = Boolean(event.cancelledAt);
  // A cancelled event is not "happening now" even inside its time window.
  const isLive = !isCancelled && isEventLive(event);
  const liveLabel = lang === 'fa' ? 'در حال برگزاری' : lang === 'sv' ? 'Pågår' : 'Happening now';
  const endedStamp = (
    <span className="stamp border-ink/15 text-ink/75">
      {lang === 'fa' ? 'برگزار شد' : lang === 'sv' ? 'Avslutat' : 'Ended'}
    </span>
  );
  const cancelledStamp = (
    <span className="stamp border-berry/30 bg-berry/10 text-berry">
      {lang === 'fa' ? 'لغو شد' : lang === 'sv' ? 'Inställt' : 'Cancelled'}
    </span>
  );

  const attendees =
    lang === 'fa'
      ? `${event.attendeeCount} نفر`
      : lang === 'sv'
        ? `${event.attendeeCount} deltagare`
        : `${event.attendeeCount} attending`;

  const handleCardClick = () => {
    if (onOpenDetails) onOpenDetails(event);
  };

  const openDetailsFromTitle = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleCardClick();
  };

  const handleRsvp = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleRsvp) onToggleRsvp(event.id);
  };

  const inviteOnlyLabel =
    lang === 'fa' ? 'فقط با دعوت' : lang === 'sv' ? 'Endast inbjudan' : 'Invite only';
  const declinedLabel =
    lang === 'fa'
      ? 'درخواست رد شد'
      : lang === 'sv'
        ? 'Begäran avslogs'
        : 'Request declined';
  const inviteOnly = !isGoing && event.joinPolicy === 'INVITE_ONLY';
  const declined = !isGoing && event.rsvpStatus === 'REJECTED';
  const pending = !isGoing && event.rsvpStatus === 'PENDING';
  const pendingLabel =
    lang === 'fa'
      ? 'در انتظار تأیید — لغو درخواست'
      : lang === 'sv'
        ? 'Väntar på svar — ångra'
        : 'Pending — cancel request';

  const joinButton = (compact = false) => {
    if (pending) {
      return (
        <button
          onClick={handleRsvp}
          aria-label={`${pendingLabel} — ${event.title}`}
          className={`inline-flex items-center gap-1.5 rounded-[8px] border border-saffron/45 bg-saffron/10 font-bold text-saffron-ink transition hover:bg-saffron/20 ${
            compact ? 'px-3 py-1.5 text-[11px]' : 'px-3.5 py-1.5 text-[11px]'
          }`}
        >
          <Ticket className="h-3 w-3" aria-hidden="true" />
          <span>{pendingLabel}</span>
        </button>
      );
    }
    if (inviteOnly || declined) {
      const blockedLabel = declined ? declinedLabel : inviteOnlyLabel;
      return (
        <button
          type="button"
          disabled
          aria-label={`${blockedLabel} — ${event.title}`}
          className={`inline-flex min-h-11 cursor-not-allowed items-center gap-1.5 rounded-[8px] border border-line bg-raised font-bold text-ink/50 lg:min-h-0 ${
            compact ? 'px-3 py-1.5 text-[11px]' : 'px-3.5 py-1.5 text-[11px]'
          }`}
        >
          <Ticket className="h-3 w-3" aria-hidden="true" />
          <span>{blockedLabel}</span>
        </button>
      );
    }
    return (
      <button
        onClick={handleRsvp}
        aria-label={`${isGoing ? t.going : t.join} — ${event.title}`}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-[8px] font-bold transition lg:min-h-0 ${
          compact ? 'px-3 py-1.5 text-[11px]' : 'px-3.5 py-1.5 text-[11px]'
        } ${
          isGoing
            ? 'border border-forest/30 bg-brand-wash text-brand-deep hover:bg-brand-wash/70'
            : 'border border-ink bg-ink text-paper hover:border-brand hover:bg-brand'
        }`}
      >
        {isGoing && <Check className="h-3 w-3" />}
        <span>{isGoing ? t.going : t.join}</span>
      </button>
    );
  };

  if (variant === 'list') {
    return (
      <article
        onClick={handleCardClick}
        className="group cursor-pointer rounded-2xl border border-line bg-surface p-3 transition duration-200 hover:border-ink/25 hover:shadow-md"
      >
        <div className="flex gap-3.5">
          <div className="h-[86px] w-[86px] shrink-0 overflow-hidden rounded-[10px] bg-raised">
            <Image
              src={event.imageUrl}
              unoptimized={!canOptimizeImage(event.imageUrl)}
              alt=""
              width={86}
              height={86}
              sizes="86px"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <span className="stamp border-brand/30 text-brand-deep">
                  {categoryLabel(event.category, lang)}
                </span>
                {event.isDemo && <DemoBadge lang={lang} />}
              </span>
              <span
                className={`stamp ${
                  isFree ? 'border-forest/35 text-forest' : 'border-saffron/50 text-saffron-ink'
                }`}
              >
                {priceLabel}
              </span>
            </div>

            <h3 className="mt-2 line-clamp-1 text-[14px] font-bold text-ink transition group-hover:text-brand">
              <button type="button" onClick={openDetailsFromTitle} className="min-h-11 text-start">
                {event.title}
                          </button>
          </h3>

            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-ink/70">
              <Calendar className="h-3 w-3 shrink-0 text-ink/65" />
              <span className="truncate">{formatEventDate(event.startsAt, lang)}</span>
              {isLive && (
                <span className="shrink-0 rounded bg-brand-wash px-1.5 py-0.5 text-[9px] font-bold text-brand-deep">
                  {liveLabel}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink/65">
              <MapPin className="h-3 w-3 shrink-0 text-brand" />
              <span className="truncate">{formatLocation(event.venue, event.city, lang)}</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-ink/65">
            <Users className="h-3.5 w-3.5 text-ink/35" />
            <span>{attendees}</span>
          </span>
          {isCancelled ? cancelledStamp : hasEnded ? endedStamp : joinButton(true)}
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={handleCardClick}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-surface transition duration-200 hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-lg"
    >
      <div className="relative h-40 overflow-hidden bg-raised">
        <Image
          src={event.imageUrl}
          unoptimized={!canOptimizeImage(event.imageUrl)}
          alt=""
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        {event.isDemo && (
          <DemoBadge lang={lang} className="absolute bottom-3 start-3 z-10 bg-paper/95" />
        )}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span className="stamp border-ink/15 bg-paper/95 text-ink">
              {categoryLabel(event.category, lang)}
            </span>
          <span
            className={`stamp bg-paper/95 ${
              isFree ? 'border-forest/35 text-forest' : 'border-saffron/60 text-saffron-ink'
            }`}
          >
            {priceLabel}
          </span>
        </div>
      </div>

      <div className="flex-1 p-4">
        <p className="eyebrow flex items-center gap-1.5 text-[9px] text-ink/65">
          <span>{formatEventDate(event.startsAt, lang)}</span>
          {isLive && (
            <span className="rounded bg-brand-wash px-1.5 py-0.5 text-[9px] font-bold text-brand-deep">
              {liveLabel}
            </span>
          )}
        </p>
        <h3 className="mt-1.5 line-clamp-2 text-[15px] font-bold leading-6 text-ink transition group-hover:text-brand">
          <button type="button" onClick={openDetailsFromTitle} className="min-h-11 text-start">
            {event.title}
          </button>
        </h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink/70">
          <MapPin className="h-3 w-3 shrink-0 text-brand" />
          <span className="truncate">{formatLocation(event.venue, event.city, lang)}</span>
        </p>
        {event.description && (
          <p className="mt-2.5 line-clamp-2 text-xs leading-6 text-ink/70">{event.description}</p>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-line px-4 py-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-ink/65">
          <Users className="h-3.5 w-3.5 text-ink/35" />
          <span>{attendees}</span>
        </span>
        {isCancelled ? cancelledStamp : hasEnded ? endedStamp : joinButton()}
      </div>
    </article>
  );
};
