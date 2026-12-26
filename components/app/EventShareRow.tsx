'use client';

import { ClipboardList } from '@/components/icons';
import { EventShareChannels } from '@/components/app/EventShareChannels';
import { EventShareNative } from '@/components/app/EventShareNative';
import { useCopyFeedback } from '@/components/app/useCopyFeedback';
import { eventLocalizedTitle } from '@/lib/eventFacts';
import { eventPageUrl } from '@/lib/eventPages';
import { EVENT_SHARE_LABELS, eventShareCaptions, eventShareTargets } from '@/lib/eventShare';
import type { Language } from '@/lib/i18n';
import type { EventItem } from '@/lib/types';

/**
 * Compact share row for the event window: neutral hint, copy-link and
 * copy-caption buttons for the current page language, one-click Telegram,
 * WhatsApp and phone links and a native share button (Web Share in browsers,
 * `@capacitor/share` in the app). It is
 * rendered for every upcoming public event, so guests and attendees can share
 * without opening the full captions kit on the event page.
 */
export function EventShareRow({ event, lang }: { event: EventItem; lang: Language }) {
  const labels = EVENT_SHARE_LABELS[lang];
  const url = eventPageUrl(lang, event.id);
  const caption = eventShareCaptions(event)[lang];
  const targets = eventShareTargets(event, lang);
  const { copyText, statusText } = useCopyFeedback({
    copied: labels.copied,
    failed: labels.rowCopyFailed,
  });
  const status = statusText('url') || statusText('caption');

  return (
    <section
      aria-label={labels.title}
      className="mb-6 rounded-xl border border-line bg-raised p-4"
    >
      <p className="text-xs font-bold text-ink">{labels.title}</p>
      <p className="mt-1 text-[11px] leading-5 text-ink/65">{labels.hint}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            void copyText('url', url);
          }}
          className="btn-ghost min-h-11 shrink-0 justify-center px-4 py-2 text-xs"
        >
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{labels.copyLink}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            void copyText('caption', caption);
          }}
          className="btn-ghost min-h-11 shrink-0 justify-center px-4 py-2 text-xs"
        >
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{labels.copyCaption}</span>
        </button>
        <span
          role="status"
          aria-live="polite"
          className="min-w-0 text-xs font-semibold text-ink/70"
        >
          {status}
        </span>
        <EventShareChannels targets={targets} channels={labels.channels} />
        <EventShareNative
          lang={lang}
          title={eventLocalizedTitle(event, lang)}
          url={url}
          labels={labels}
        />
      </div>
    </section>
  );
}
