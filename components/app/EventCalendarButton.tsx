'use client';

import { useEffect, useRef, useState } from 'react';
import { Download } from '@/components/icons';
import { api } from '@/lib/api';
import { EVENT_CALENDAR_LABELS, saveEventCalendar } from '@/lib/eventCalendar';
import type { Language } from '@/lib/i18n';

/**
 * Calendar download action shared by the event detail modal and the public
 * event page. It owns the busy and error state and the button markup.
 */
export function EventCalendarButton({
  eventId,
  lang,
  className = '',
  getSessionEpoch,
}: {
  eventId: string;
  lang: Language;
  className?: string;
  getSessionEpoch?: () => number;
}) {
  const copy = EVENT_CALENDAR_LABELS[lang];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function handleCalendar() {
    const epoch = getSessionEpoch?.();
    const isCurrent = () =>
      mountedRef.current && (!getSessionEpoch || getSessionEpoch() === epoch);
    setBusy(true);
    setError(false);
    const ok = await saveEventCalendar(
      (id) => api.downloadEventCalendar(id, lang),
      eventId,
      { isCurrent, dialogTitle: copy.action }
    );
    if (!isCurrent()) {
      if (mountedRef.current) setBusy(false);
      return;
    }
    setBusy(false);
    setError(!ok);
  }

  return (
    <div className={`flex flex-col items-start gap-1.5 ${className}`.trim()}>
      <button
        type="button"
        onClick={() => {
          void handleCalendar();
        }}
        disabled={busy}
        className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-brand hover:underline disabled:opacity-60"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{copy.action}</span>
      </button>
      {error ? (
        <p role="alert" className="text-xs text-berry">
          {copy.error}
        </p>
      ) : null}
    </div>
  );
}
