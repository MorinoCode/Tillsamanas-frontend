'use client';

import React, { useState } from 'react';
import { RefreshCw } from '@/components/icons';
import { Language } from '@/lib/i18n';

const LABELS = {
  refresh: {
    fa: { idle: 'تازه‌سازی', busy: 'در حال تازه‌سازی…' },
    sv: { idle: 'Uppdatera', busy: 'Uppdaterar…' },
    en: { idle: 'Refresh', busy: 'Refreshing…' },
  },
  retry: {
    fa: { idle: 'تلاش دوباره', busy: 'در حال تلاش…' },
    sv: { idle: 'Försök igen', busy: 'Försöker…' },
    en: { idle: 'Try again', busy: 'Trying…' },
  },
} as const;

interface RefreshButtonProps {
  onRefresh: () => Promise<void> | void;
  lang: Language;
  kind?: keyof typeof LABELS;
  className?: string;
}

/**
 * One guarded recovery button for every empty or failed list. It blocks a
 * double click while the request is in flight and announces the busy state.
 */
export const RefreshButton: React.FC<RefreshButtonProps> = ({
  onRefresh,
  lang,
  kind = 'refresh',
  className,
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const labels = LABELS[kind][lang];

  const refresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void refresh()}
      disabled={isRefreshing}
      aria-busy={isRefreshing}
      className={
        className ??
        'inline-flex min-h-11 items-center gap-2 rounded-[8px] border border-line bg-surface px-4 py-2.5 text-xs font-bold text-ink/80 transition hover:border-ink/30 disabled:opacity-50'
      }
    >
      <RefreshCw
        className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      {isRefreshing ? labels.busy : labels.idle}
    </button>
  );
};
