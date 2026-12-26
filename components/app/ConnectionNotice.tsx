'use client';

import React, { useEffect, useState } from 'react';
import { Clock3, Wifi, WifiOff } from '@/components/icons';
import { api, type ApiConnectionState, type ApiRateLimit } from '@/lib/api';
import type { Language } from '@/lib/i18n';
import { RefreshButton } from '@/components/app/RefreshButton';

interface ConnectionNoticeProps {
  lang: Language;
  onRetry: () => Promise<void> | void;
  /** Modals render the notice inside their dialog so focus stays inside it. */
  inline?: boolean;
}

const COPY = {
  offline: {
    fa: {
      title: 'اتصال قطع شده است',
      body: 'داده‌های نمایش‌داده‌شده ممکن است قدیمی باشند. برای دریافت نسخهٔ تازه دوباره تلاش کنید.',
    },
    sv: {
      title: 'Anslutningen är bruten',
      body: 'Det som visas kan vara inaktuellt. Försök igen för att hämta färska uppgifter.',
    },
    en: {
      title: 'You are offline',
      body: 'What you see may be out of date. Try again to get fresh data.',
    },
  },
  rate: {
    fa: {
      title: 'درخواست‌های زیادی فرستاده شد',
      body: 'کمی صبر کنید و سپس دوباره تلاش کنید.',
    },
    sv: {
      title: 'För många förfrågningar',
      body: 'Vänta en stund och försök sedan igen.',
    },
    en: {
      title: 'Too many requests',
      body: 'Wait a moment, then try again.',
    },
  },
  stale: {
    fa: {
      title: 'اتصال دوباره برقرار شد',
      body: 'داده‌های نمایش‌داده‌شده ممکن است قدیمی باشند. برای دریافت نسخهٔ تازه دوباره تلاش کنید.',
    },
    sv: {
      title: 'Anslutningen är tillbaka',
      body: 'Det som visas kan vara inaktuellt. Försök igen för att hämta färska uppgifter.',
    },
    en: {
      title: 'You are back online',
      body: 'What you see may be out of date. Try again to get fresh data.',
    },
  },
} as const;

interface ConnectionNoticeViewProps extends ConnectionNoticeProps {
  online: boolean;
  stale?: boolean;
  rateLimit: ApiRateLimit | null;
}

/** Pure rendering seam: the wrapper below only owns live transport state. */
export function ConnectionNoticeView({
  online,
  stale = false,
  rateLimit,
  lang,
  onRetry,
  inline = false,
}: ConnectionNoticeViewProps) {
  if (online && !stale && !rateLimit) return null;

  // A rate refusal is the reason the retry failed, even when the connection
  // also came back and the page is still stale. Do not hide the wait copy
  // behind the weaker "back online" state.
  const kind = !online ? 'offline' : rateLimit ? 'rate' : 'stale';
  const copy = COPY[kind][lang];
  const Icon = kind === 'offline' ? WifiOff : kind === 'stale' ? Wifi : Clock3;

  return (
    <div
      data-testid="connection-notice"
      className={
        inline
          ? 'border-b border-line bg-saffron-wash px-4 py-3'
          : 'border-b border-line bg-saffron-wash px-4 py-3'
      }
    >
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-2"
      >
        <Icon
          aria-hidden="true"
          className={`h-5 w-5 shrink-0 ${kind === 'rate' ? 'text-berry' : 'text-saffron-ink'}`}
        />
        <p className="min-w-0 flex-1 text-xs leading-5 text-ink sm:text-sm">
          <strong className="font-bold">{copy.title}.</strong> {copy.body}
        </p>
        <RefreshButton
          onRefresh={onRetry}
          lang={lang}
          kind="retry"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-[8px] border border-ink/20 bg-surface px-4 py-2.5 text-xs font-bold text-ink transition hover:border-ink/40"
        />
      </div>
    </div>
  );
}

/**
 * The one connectivity/rate-limit surface. It subscribes to the transport
 * instead of reading a one-time snapshot, so a drop after a successful load
 * changes the UI immediately and a reconnect can be retried from here.
 */
export const ConnectionNotice: React.FC<ConnectionNoticeProps> = ({
  lang,
  onRetry,
  inline,
}) => {
  const [connection, setConnection] = useState<ApiConnectionState>({
    online: api.isOnline,
    stale: api.isStale,
  });
  const [rateLimit, setRateLimit] = useState<ApiRateLimit | null>(null);
  // The server cannot know the browser's connection, so wait for hydration
  // before rendering anything. This also keeps the first HTML deterministic.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return api.onConnectionChange(setConnection);
  }, []);

  useEffect(() => api.onRateLimit(setRateLimit), []);

  if (!mounted) return null;
  return (
    <ConnectionNoticeView
      online={connection.online}
      stale={connection.stale}
      rateLimit={rateLimit}
      lang={lang}
      onRetry={onRetry}
      inline={inline}
    />
  );
};
