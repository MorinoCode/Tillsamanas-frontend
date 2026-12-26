'use client';

import React, { useEffect, useState } from 'react';
import { Flag, RefreshCw, X } from '@/components/icons';
import { Language } from '@/lib/i18n';
import { Modal } from '@/components/ui/Modal';
import { REPORT_REASON_LABELS } from '@/lib/guidelines';
import { ReportReason, ReportTargetType } from '@/lib/types';

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  label?: string;
}

const COPY = {
  fa: {
    title: 'گزارش تخلف',
    intro: 'این گزارش برای تیم ایمنی ارسال می‌شود. طرف مقابل خبردار نمی‌شود.',
    reason: 'دلیل',
    details: 'توضیح بیشتر (اختیاری)',
    detailsPlaceholder: 'چه اتفاقی افتاد؟ اگر ممکن است زمان و جزئیات را بنویسید.',
    submit: 'ارسال گزارش',
    cancel: 'انصراف',
    close: 'بستن',
    sent: 'گزارش ثبت شد.',
    failed: 'ثبت گزارش ناموفق بود. دوباره تلاش کنید.',
  },
  sv: {
    title: 'Anmäl ett regelbrott',
    intro: 'Anmälan går till säkerhetsteamet. Personen får inte veta vem som anmälde.',
    reason: 'Orsak',
    details: 'Mer information (valfritt)',
    detailsPlaceholder: 'Vad hände? Ange gärna tid och detaljer.',
    submit: 'Skicka anmälan',
    cancel: 'Avbryt',
    close: 'Stäng',
    sent: 'Anmälan mottagen.',
    failed: 'Anmälan kunde inte skickas. Försök igen.',
  },
  en: {
    title: 'Report a violation',
    intro: 'This goes to the safety team. The other person is not told who reported.',
    reason: 'Reason',
    details: 'More details (optional)',
    detailsPlaceholder: 'What happened? Include time and details if you can.',
    submit: 'Send report',
    cancel: 'Cancel',
    close: 'Close',
    sent: 'Report received.',
    failed: 'Could not send the report. Please try again.',
  },
} as const;

interface ReportModalProps {
  target: ReportTarget | null;
  onClose: () => void;
  onSubmit: (input: {
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details?: string;
  }) => Promise<boolean>;
  lang: Language;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  target,
  onClose,
  onSubmit,
  lang,
}) => {
  const copy = COPY[lang];
  const [reason, setReason] = useState<ReportReason>('HARASSMENT');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setReason('HARASSMENT');
      setDetails('');
      setError(null);
    }
  }, [target]);

  if (!target) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    setError(null);
    const ok = await onSubmit({
      targetType: target.targetType,
      targetId: target.targetId,
      reason,
      details: details.trim() || undefined,
    });
    setSending(false);
    if (ok) onClose();
    else setError(copy.failed);
  };

  return (
    <Modal
      open={!!target}
      onClose={onClose}
      label={copy.title}
      overlayClassName="animate-fade-in"
      panelClassName="max-w-md p-5"
    >
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-berry/10 text-berry">
            <Flag className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-ink">{copy.title}</h3>
            <p className="mt-0.5 text-[11px] leading-5 text-ink/65">{copy.intro}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.close}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-raised text-ink/70 hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {target.label && (
          <p className="rounded-lg border border-line bg-raised px-3 py-2 text-[11px] text-ink/70">
            {target.label}
          </p>
        )}

        <fieldset>
          <legend className="mb-1.5 text-[11px] font-semibold text-ink/75">{copy.reason}</legend>
          <div className="grid gap-1.5">
            {Object.entries(REPORT_REASON_LABELS).map(([value, labels]) => (
              <label
                key={value}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                  reason === value
                    ? 'border-brand bg-brand-wash text-ink'
                    : 'border-line bg-surface text-ink/75'
                }`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={value}
                  checked={reason === value}
                  onChange={() => setReason(value as ReportReason)}
                  className="accent-brand"
                />
                <span>{labels[lang]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="report-details" className="mb-1.5 block text-[11px] font-semibold text-ink/75">
            {copy.details}
          </label>
          <textarea
            id="report-details"
            rows={3}
            maxLength={2000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={copy.detailsPlaceholder}
            className="w-full resize-none rounded-xl border border-line bg-raised px-3 py-2 text-xs leading-6 text-ink outline-none focus:border-brand"
          />
        </div>

        {error && (
          <p role="alert" className="text-[11px] text-berry">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn-ghost min-h-11 flex-1 py-2 text-xs">
            {copy.cancel}
          </button>
          <button
            type="submit"
            disabled={sending}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-berry px-3 py-2 text-xs font-bold text-white transition hover:bg-berry/90 disabled:opacity-50"
          >
            {sending && <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {copy.submit}
          </button>
        </div>
      </form>
    </Modal>
  );
};
