'use client';

import { useId } from 'react';
import { ClipboardList } from '@/components/icons';
import { EventShareChannels } from '@/components/app/EventShareChannels';
import { EventShareNative } from '@/components/app/EventShareNative';
import { useCopyFeedback } from '@/components/app/useCopyFeedback';
import { EVENT_SHARE_LABELS, type EventShareLabels, type EventShareTargets } from '@/lib/eventShare';
import type { Language } from '@/lib/i18n';
import { LANGUAGES } from '@/lib/routes';

interface EventShareKitProps {
  lang: Language;
  /** Absolute canonical URL of this page in the page language. */
  url: string;
  captions: Record<Language, string>;
  /** Prefilled Telegram, WhatsApp and phone share links for this page. */
  targets: EventShareTargets;
  /** Page labels; defaults to the event wording. Guides and city hubs pass their own. */
  labels?: EventShareLabels;
  /** Page title given to the native share sheet; defaults to the share title. */
  title?: string;
}

/**
 * Sharing kit for an upcoming public event, guide or city hub: the canonical
 * link, one-click Telegram, WhatsApp and phone links, a native share button
 * (Web Share in browsers, `@capacitor/share` in the app), a copy button for the
 * URL and one prewritten
 * caption per language with its own copy button. Captions stay visible as
 * plain text in the server HTML, so a visitor without JavaScript (or with a
 * blocked clipboard) can still select and copy them.
 */
export function EventShareKit({
  lang,
  url,
  captions,
  targets,
  labels = EVENT_SHARE_LABELS[lang],
  title = labels.title,
}: EventShareKitProps) {
  const titleId = `${useId()}-event-share-title`;
  const { copyText, statusText } = useCopyFeedback({
    copied: labels.copied,
    failed: labels.copyFailed,
  });

  return (
    <section
      aria-labelledby={titleId}
      className="mt-8 rounded-2xl border border-line bg-paper/60 p-5"
    >
      <h2 id={titleId} className="display text-xl text-ink">
        {labels.title}
      </h2>
      <p className="mt-2 max-w-3xl text-xs leading-6 text-ink/65">{labels.hint}</p>

      <div className="mt-5">
        <p className="text-[11px] font-semibold text-ink/55">{labels.linkLabel}</p>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center">
          <code
            className="min-w-0 flex-1 break-all rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink/80"
            dir="ltr"
          >
            {url}
          </code>
          <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-2">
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
            <span
              role="status"
              aria-live="polite"
              className="min-w-0 text-xs font-semibold text-ink/70"
            >
              {statusText('url')}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <EventShareChannels targets={targets} channels={labels.channels} />
        <EventShareNative lang={lang} title={title} url={url} labels={labels} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3">
        {LANGUAGES.map((captionLang) => {
          const text = captions[captionLang];
          const captionLabel = labels.captionLangs[captionLang];
          const captionId = `${titleId}-${captionLang}`;
          return (
            <div
              key={captionLang}
              role="group"
              aria-labelledby={captionId}
              className="rounded-xl border border-line bg-surface p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={captionId} className="text-xs font-bold text-ink">
                  {captionLabel}
                </h3>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void copyText(captionLang, text);
                    }}
                    aria-label={`${labels.copyCaption}: ${captionLabel}`}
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
                    {statusText(captionLang)}
                  </span>
                </div>
              </div>
              <p
                lang={captionLang}
                dir={captionLang === 'fa' ? 'rtl' : 'ltr'}
                className="mt-2 whitespace-pre-line break-words text-xs leading-6 text-ink/75"
              >
                {text}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
