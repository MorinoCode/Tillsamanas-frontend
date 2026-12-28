'use client';

import React from 'react';
import Image from 'next/image';
import { AlertTriangle, Calendar, MapPin, User, X } from '@/components/icons';
import { EventCalendarButton } from '@/components/app/EventCalendarButton';
import { isPublicEventPage } from '@/lib/eventPages';
import { EventItem } from '@/lib/types';
import { categoryLabel, DICTIONARY, Language } from '@/lib/i18n';
import { formatEventDate, hasEventEnded, isEventLive } from '@/lib/time';
import { canOptimizeImage, eventImageSrc } from '@/lib/images';
import { formatLocation } from '@/lib/location';
import { Modal } from '@/components/ui/Modal';
import { DemoDataBanner } from '@/components/app/DemoData';
import { AttendeeDecisionPanel } from './event-detail/AttendeeDecisionPanel';
import { EventDetailFooter } from './event-detail/EventDetailFooter';
import { CHANNEL_COPY } from './event-detail/conversationCopy';
import { EventGroupChat } from './event-detail/EventGroupChat';
import { SwishPaymentCard } from './event-detail/SwishPaymentCard';

interface EventDetailModalProps {
  event: EventItem | null;
  onClose: () => void;
  onToggleRsvp: (eventId: string) => void;
  onEdit?: (event: EventItem) => void;
  onCopy?: (event: EventItem) => void;
  onCancel?: (eventId: string) => void;
  onOpenUser?: (user: import('@/lib/types').User) => void;
  onBlockHost?: (hostId: string, blocked: boolean) => void;
  onReportEvent?: (eventId: string) => void;
  onReportMessage?: (messageId: string, label: string) => void;
  onRemoveAttendee?: (eventId: string, userId: string, reason?: string) => Promise<boolean>;
  onDelete?: (eventId: string) => void;
  /** Guests may see that comments exist, and sign in to read them. */
  onSignIn?: () => void;
  onDecideAttendee?: (
    eventId: string,
    userId: string,
    approve: boolean,
    reason?: string
  ) => Promise<boolean>;
  /** Private address and details belong to signed-in viewers only. */
  viewerIsAuthenticated: boolean;
  /** Signed-in member id so group chat messages align properly. */
  currentUserId?: string;
  lang: Language;
  /** Session boundary check so a late calendar download is dropped. */
  getSessionEpoch?: () => number;
  /** Offline/rate notice, inside the dialog so its retry stays focusable. */
  notice?: React.ReactNode;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  onClose,
  onToggleRsvp,
  onEdit,
  onCopy,
  onCancel,
  onOpenUser,
  onBlockHost,
  onReportEvent,
  onReportMessage,
  onRemoveAttendee,
  onDelete,
  onSignIn,
  onDecideAttendee,
  viewerIsAuthenticated,
  currentUserId,
  lang,
  getSessionEpoch,
  notice,
}) => {
  if (!event) return null;
  const imageSrc = eventImageSrc(event.imageUrl);
  const t = DICTIONARY[lang];
  const hasEnded = hasEventEnded(event);
  const isCancelled = Boolean(event.cancelledAt);
  // Host controls require both the server's host flag and a signed-in viewer.
  // This stops a stale or crafted `isHost` card from exposing the guest list
  // and approve/decline controls to a guest after logout.
  const canManage = Boolean(viewerIsAuthenticated && event.isHost && onDecideAttendee);
  const hasGroupChat = Boolean(
    viewerIsAuthenticated && (event.isHost || event.isGoing) && !event.isDemo
  );
  const canShareEvent = !isCancelled && !hasEnded && isPublicEventPage(event);
  const canDecide = Boolean(canManage && !isCancelled && !hasEnded);
  const isLive = !isCancelled && isEventLive(event);
  const liveLabel = lang === 'fa' ? 'در حال برگزاری' : lang === 'sv' ? 'Pågår' : 'Happening now';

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
          src={imageSrc}
          unoptimized={!canOptimizeImage(imageSrc)}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, 512px"
          className="object-cover rounded-t-2xl"
        />
        <button
          onClick={onClose}
          aria-label={lang === 'fa' ? 'بستن' : lang === 'sv' ? 'Stäng' : 'Close'}
          className="absolute top-4 end-4 flex h-11 w-11 items-center justify-center rounded-full bg-paper/90 shadow-md backdrop-blur-md transition hover:bg-paper"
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
        <h2 id="event-detail-title" className="text-xl font-bold text-ink mb-1">
          {event.title}
        </h2>
        {event.persianTitle && <p className="text-sm text-ink/70 mb-4">{event.persianTitle}</p>}
        {event.isDemo && <DemoDataBanner lang={lang} events={[event]} />}

        <div className="flex flex-col gap-2.5 py-4 border-y border-line my-4">
          <div className="flex items-center gap-2.5 text-sm text-ink/80">
            <Calendar className="w-4 h-4" />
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
            <MapPin className="w-4 h-4" />
            <span>{formatLocation(event.venue, event.city, lang)}</span>
          </div>
          {viewerIsAuthenticated && event.privateVenue && (
            <div className="rounded-lg border border-saffron/25 bg-saffron/10 px-3 py-2 text-xs leading-5 text-ink/80">
              <strong>
                {lang === 'fa' ? 'آدرس دقیق: ' : lang === 'sv' ? 'Exakt adress: ' : 'Exact address: '}
              </strong>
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
              <User className="w-4 h-4" />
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

        {viewerIsAuthenticated && event.priceSEK > 0 && event.swishNumber && (
          <SwishPaymentCard
            swishNumber={event.swishNumber}
            swishRecipient={event.swishRecipient}
            priceSEK={event.priceSEK}
            eventTitle={event.title}
            lang={lang}
          />
        )}

        <EventCalendarButton
          eventId={event.id}
          lang={lang}
          className="mb-6"
          getSessionEpoch={getSessionEpoch}
        />

        {hasGroupChat && (
          <EventGroupChat
            key={`chat-${event.id}`}
            eventId={event.id}
            lang={lang}
            currentUserId={currentUserId}
            viewerIsHost={event.isHost}
            onReportMessage={onReportMessage}
          />
        )}

        {!event.isDemo &&
          (viewerIsAuthenticated ? (
            <EventGroupChat
              key={`comments-${event.id}`}
              eventId={event.id}
              lang={lang}
              channel="PUBLIC"
              currentUserId={currentUserId}
              viewerIsHost={event.isHost}
              showMute={!hasGroupChat}
              onReportMessage={onReportMessage}
            />
          ) : onSignIn ? (
            <section className="mb-6 rounded-xl border border-line bg-raised p-4">
              <h3 className="text-xs font-bold text-ink">{CHANNEL_COPY.PUBLIC[lang].title}</h3>
              <button
                type="button"
                onClick={onSignIn}
                className="btn-ghost mt-2 min-h-11 px-3 py-1.5 text-[11px]"
              >
                {lang === 'fa'
                  ? 'برای دیدن و نوشتن نظر وارد شوید'
                  : lang === 'sv'
                    ? 'Logga in för att läsa och skriva'
                    : 'Sign in to read and write comments'}
              </button>
            </section>
          ) : null)}

        {canManage && event.attendees && (
          <AttendeeDecisionPanel
            event={event}
            canDecide={canDecide}
            lang={lang}
            onOpenUser={onOpenUser}
            onDecideAttendee={onDecideAttendee}
            onRemoveAttendee={onRemoveAttendee}
          />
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
                {lang === 'fa'
                  ? `ظرفیت: ${event.spotsLeft}`
                  : lang === 'sv'
                    ? `Platser: ${event.spotsLeft}`
                    : `Capacity: ${event.spotsLeft}`}
              </span>
            )}
          </div>
        </div>

        <EventDetailFooter
          event={event}
          viewerIsAuthenticated={viewerIsAuthenticated}
          canManage={canManage}
          canShareEvent={canShareEvent}
          isCancelled={isCancelled}
          hasEnded={hasEnded}
          lang={lang}
          onEdit={onEdit}
          onCopy={onCopy}
          onCancel={onCancel}
          onDelete={onDelete}
          onBlockHost={onBlockHost}
          onReportEvent={onReportEvent}
          onToggleRsvp={onToggleRsvp}
        />
      </div>
    </Modal>
  );
};
