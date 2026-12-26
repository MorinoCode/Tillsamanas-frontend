'use client';

import React from 'react';
import { FlaskConical } from '@/components/icons';
import { Language } from '@/lib/i18n';
import { EventItem } from '@/lib/types';

/**
 * How seeded sample content announces itself, in one place.
 *
 * The flag comes from the API (`event.isDemo`, set by the database row), so the
 * label follows the data instead of a build-time guess: a real environment has
 * no demo rows and therefore no banner, and any environment that does show them
 * says so in the visitor's own language. Every surface that can render an event
 * — feed, search results, landing preview, detail dialog, invite lists — takes
 * its label from here.
 */
export const DEMO_COPY: Record<Language, { label: string; body: string; badge: string }> = {
  fa: {
    label: 'دادهٔ نمایشی',
    body: 'این رویدادها نمونه‌اند و برای نمایش محصول ساخته شده‌اند، نه دورهمی‌های واقعی این هفته.',
    badge: 'نمایشی',
  },
  sv: {
    label: 'Demodata',
    body: 'De här evenemangen är exempel som visar produkten – inte riktiga träffar den här veckan.',
    badge: 'Demo',
  },
  en: {
    label: 'Demo data',
    body: 'These events are samples that show the product — not real gatherings this week.',
    badge: 'Demo',
  },
};

function hasDemoEvents(events: readonly EventItem[]): boolean {
  return events.some((event) => event.isDemo === true);
}

/** The small "demo" stamp on a card or a list row. */
export const DemoBadge: React.FC<{ lang: Language; className?: string }> = ({
  lang,
  className = '',
}) => (
  <span className={`stamp border-saffron/60 text-saffron-ink ${className}`}>
    {DEMO_COPY[lang].badge}
  </span>
);

/** The page-level notice: shown only when a sample row is actually rendered. */
export const DemoDataBanner: React.FC<{ lang: Language; events: readonly EventItem[] }> = ({
  lang,
  events,
}) => {
  if (!hasDemoEvents(events)) return null;

  const copy = DEMO_COPY[lang];

  return (
    <div
      role="note"
      className="mb-6 flex items-start gap-3 rounded-2xl border border-saffron/40 bg-saffron-wash/70 p-4"
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-saffron text-ink"
      >
        <FlaskConical className="h-4 w-4" />
      </span>
      <p className="text-xs leading-6 text-ink/80">
        <strong className="font-bold text-saffron-ink">{copy.label}</strong>
        <span className="mx-1.5" aria-hidden="true">
          —
        </span>
        {copy.body}
      </p>
    </div>
  );
};
