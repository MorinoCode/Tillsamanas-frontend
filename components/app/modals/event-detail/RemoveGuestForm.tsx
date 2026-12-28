'use client';

import React, { useState } from 'react';
import type { Language } from '@/lib/i18n';

const COPY: Record<
  Language,
  { open: string; reason: string; confirm: string; removing: string; keep: string }
> = {
  fa: {
    open: 'حذف مهمان',
    reason: 'دلیل (اختیاری، برای مهمان ارسال می‌شود)',
    confirm: 'حذف از رویداد',
    removing: 'در حال حذف…',
    keep: 'انصراف',
  },
  sv: {
    open: 'Ta bort gäst',
    reason: 'Anledning (valfritt, skickas till gästen)',
    confirm: 'Ta bort från evenemanget',
    removing: 'Tar bort…',
    keep: 'Avbryt',
  },
  en: {
    open: 'Remove guest',
    reason: 'Reason (optional, shared with the guest)',
    confirm: 'Remove from event',
    removing: 'Removing…',
    keep: 'Cancel',
  },
};

/** Two steps on purpose: a removed guest cannot join this event again. */
export const RemoveGuestForm: React.FC<{
  lang: Language;
  guestName: string;
  onRemove: (reason?: string) => Promise<boolean>;
}> = ({ lang, guestName, onRemove }) => {
  const copy = COPY[lang];
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [removing, setRemoving] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${copy.open} — ${guestName}`}
        className="min-h-11 px-1 text-[11px] font-semibold text-ink/65 hover:text-berry"
      >
        {copy.open}
      </button>
    );
  }

  const remove = async () => {
    setRemoving(true);
    try {
      await onRemove(reason.trim() || undefined);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <input
        type="text"
        autoFocus
        value={reason}
        maxLength={500}
        disabled={removing}
        onChange={(event) => setReason(event.target.value)}
        placeholder={copy.reason}
        aria-label={`${copy.reason} — ${guestName}`}
        className="min-h-11 w-full rounded-md border border-line bg-paper px-2.5 py-2 text-xs text-ink placeholder:text-ink/40 focus:border-brand focus:outline-none"
      />
      <span className="flex gap-1">
        <button
          type="button"
          disabled={removing}
          onClick={() => void remove()}
          className="min-h-11 rounded-md bg-berry/10 px-3 py-1.5 text-[11px] font-bold text-berry disabled:cursor-wait disabled:opacity-60"
        >
          {removing ? copy.removing : copy.confirm}
        </button>
        <button
          type="button"
          disabled={removing}
          onClick={() => setOpen(false)}
          className="min-h-11 rounded-md px-3 py-1.5 text-[11px] font-bold text-ink/70"
        >
          {copy.keep}
        </button>
      </span>
    </div>
  );
};
