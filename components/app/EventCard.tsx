'use client';

import React from 'react';
import ReadingMorphCard, { type ReadingStat } from '@/components/ui/reading-morph-card';
import { EventItem } from '@/lib/types';
import { categoryLabel, DICTIONARY, DOCUMENT_LANG, Language } from '@/lib/i18n';
import { eventImageSrc } from '@/lib/images';
import { formatEventDay, formatEventTime, hasEventEnded, isEventLive } from '@/lib/time';
import { formatLocation } from '@/lib/location';

export type EventCardVariant = 'featured' | 'list';

interface EventCardProps {
  event: EventItem;
  lang: Language;
  variant?: EventCardVariant;
  onToggleRsvp?: (eventId: string) => void;
  onOpenDetails?: (event: EventItem) => void;
  /** Public event page URL; the title becomes a real link that still opens the modal on click. */
  href?: string;
  /** Load the cover image immediately (first card on a list, above the fold). */
  imagePriority?: boolean;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  lang,
  variant = 'featured',
  onToggleRsvp,
  onOpenDetails,
  href,
  imagePriority,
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
  const endedLabel = lang === 'fa' ? 'برگزار شد' : lang === 'sv' ? 'Avslutat' : 'Ended';
  const cancelledLabel = lang === 'fa' ? 'لغو شد' : lang === 'sv' ? 'Inställt' : 'Cancelled';
  const inviteOnlyLabel =
    lang === 'fa' ? 'فقط با دعوت' : lang === 'sv' ? 'Endast inbjudan' : 'Invite only';
  const manageLabel = lang === 'fa' ? 'مدیریت رویداد' : lang === 'sv' ? 'Hantera' : 'Manage';
  const declinedLabel =
    lang === 'fa' ? 'درخواست رد شد' : lang === 'sv' ? 'Begäran avslogs' : 'Request declined';
  const pendingLabel =
    lang === 'fa'
      ? 'در انتظار تأیید — لغو درخواست'
      : lang === 'sv'
        ? 'Väntar på svar — ångra'
        : 'Pending — cancel request';
  const fallbackSynopsis =
    lang === 'fa'
      ? 'هنوز توضیحی برای این رویداد ثبت نشده است.'
      : lang === 'sv'
        ? 'Ingen beskrivning har lagts till för det här evenemanget än.'
        : 'No description has been added for this event yet.';

  const attendeeWord = lang === 'fa' ? 'نفر' : lang === 'sv' ? 'deltagare' : 'attending';

  const category = categoryLabel(event.category, lang);
  const location = formatLocation(event.venue, event.city, lang);
  const author = category ? `${category} · ${location}` : location;
  const synopsis = event.description.trim() || fallbackSynopsis;

  const hostName = event.hostName?.trim();
  const stats = React.useMemo<ReadingStat[]>(
    () => [
      { value: formatEventDay(event.startsAt, lang), label: formatEventTime(event.startsAt, lang) },
      { value: priceLabel, label: t.price },
      { value: String(event.attendeeCount), label: attendeeWord },
      { value: hostName || category, label: hostName ? t.host : '', restOnly: true },
    ],
    [event.startsAt, event.attendeeCount, lang, priceLabel, attendeeWord, hostName, category, t]
  );

  const inviteOnly = !isGoing && event.joinPolicy === 'INVITE_ONLY';
  const declined = !isGoing && event.rsvpStatus === 'REJECTED';
  const pending = !isGoing && event.rsvpStatus === 'PENDING';
  // A host manages the event; tapping must never drop their own place.
  const isHost = event.isHost === true;
  const actionLabel = isCancelled
    ? cancelledLabel
    : hasEnded
      ? endedLabel
      : isHost
        ? manageLabel
      : pending
        ? pendingLabel
        : inviteOnly
          ? inviteOnlyLabel
          : declined
            ? declinedLabel
            : isGoing
              ? t.going
              : t.join;
  const actionDisabled = isCancelled || hasEnded || (!isHost && (inviteOnly || declined));

  const handleCardClick = () => {
    if (onOpenDetails) onOpenDetails(event);
  };

  const handleRsvp = () => {
    if (isHost) return handleCardClick();
    if (onToggleRsvp) onToggleRsvp(event.id);
  };

  return (
    <article
      id={`event-${event.id}`}
      onClick={handleCardClick}
      data-variant={variant}
      className="group relative cursor-pointer"
    >
      {isLive && (
        <div className="event-badges pointer-events-none absolute -top-3 end-3 z-10">
          <span className="stamp border-brand/30 bg-surface text-brand-deep">{liveLabel}</span>
        </div>
      )}
      <ReadingMorphCard
        title={event.title}
        author={author}
        synopsis={synopsis}
        stats={stats}
        scenes={[{ src: eventImageSrc(event.imageUrl), alt: `${event.title.trim()} — ${author}` }]}
        resumeLabel={actionLabel}
        actionAriaLabel={`${actionLabel} — ${event.title}`}
        actionDisabled={actionDisabled}
        onResume={actionDisabled ? undefined : handleRsvp}
        onOpen={handleCardClick}
        openHref={href}
        priority={imagePriority}
        width="100%"
        height="var(--card-height, 544px)"
        dir={DOCUMENT_LANG[lang].dir}
        labels={{
          roleDescription:
            lang === 'fa' ? 'کارت رویداد' : lang === 'sv' ? 'evenemangskort' : 'event card',
        }}
      />
    </article>
  );
};
