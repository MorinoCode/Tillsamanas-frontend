'use client';

import React from 'react';
import { Check } from '@/components/icons';
import { useCopyFeedback } from '@/components/app/useCopyFeedback';
import { Language } from '@/lib/i18n';

interface SwishPaymentCardProps {
  swishNumber: string;
  swishRecipient?: string | null;
  priceSEK: number;
  eventTitle: string;
  lang: Language;
}

export const SwishPaymentCard: React.FC<SwishPaymentCardProps> = ({
  swishNumber,
  swishRecipient,
  priceSEK,
  eventTitle,
  lang,
}) => {
  const { copyText, statusText } = useCopyFeedback({
    copied: lang === 'fa' ? 'کپی شد' : lang === 'sv' ? 'Kopierat' : 'Copied',
    failed:
      lang === 'fa'
        ? 'کپی ناموفق بود'
        : lang === 'sv'
          ? 'Kunde inte kopiera'
          : 'Could not copy',
  });

  // Swish expects digits only (e.g. 0701234567 or 1231234567) and a short message.
  const digitsOnly = swishNumber.replace(/\D/g, '');
  const cleanNumber = digitsOnly || swishNumber.replace(/[\s-]/g, '');
  const safeMessage =
    eventTitle
      .replace(/[^\w\s.,:\-åäöÅÄÖ]/g, '')
      .trim()
      .slice(0, 50) || 'Tillsamanas';
  const swishPayload = JSON.stringify({
    version: 1,
    payee: { value: cleanNumber },
    amount: { value: priceSEK },
    message: { value: safeMessage },
  });
  const swishDeepLink = `swish://payment?data=${encodeURIComponent(swishPayload)}`;
  const copyFeedback = statusText('swish');

  return (
    <div className="mb-6 rounded-xl border border-forest/25 bg-forest/[0.06] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-forest">
            Swish · {priceSEK} kr
          </span>
          <p className="mt-1 font-mono text-sm font-bold text-ink" dir="ltr">
            {swishNumber}
          </p>
          {swishRecipient && <p className="text-xs text-ink/70">{swishRecipient}</p>}
          <p className="mt-1 text-[10px] text-ink/60">
            {lang === 'fa'
              ? 'فقط برای میزبان و مهمان‌های تأییدشده نمایش داده می‌شود.'
              : lang === 'sv'
                ? 'Visas endast för värden och godkända gäster.'
                : 'Visible only to the host and approved guests.'}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <button
            type="button"
            onClick={() => void copyText('swish', cleanNumber)}
            className="btn-ghost inline-flex min-h-11 items-center justify-center gap-1 px-3 py-1.5 text-[11px]"
          >
            {copyFeedback && <Check className="h-3.5 w-3.5 text-forest" aria-hidden="true" />}
            <span>
              {copyFeedback ||
                (lang === 'fa' ? 'کپی شماره' : lang === 'sv' ? 'Kopiera' : 'Copy')}
            </span>
          </button>
          <a
            href={swishDeepLink}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-forest px-3 py-1.5 text-center text-[11px] font-bold text-white transition hover:bg-forest/90"
          >
            {lang === 'fa' ? 'باز کردن Swish' : lang === 'sv' ? 'Öppna Swish' : 'Open Swish'}
          </a>
        </div>
      </div>
    </div>
  );
};
