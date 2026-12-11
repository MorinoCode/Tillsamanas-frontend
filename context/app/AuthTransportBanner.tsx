'use client';

import type { Language } from '@/lib/i18n';

interface AuthTransportBannerProps {
  message: string;
  lang: Language;
}

export function AuthTransportBanner({ message, lang }: AuthTransportBannerProps) {
  return (
    <div
      role="alert"
      data-testid="auth-transport-error"
      className="fixed inset-x-3 bottom-20 z-[80] mx-auto max-w-2xl rounded-xl border border-berry/40 bg-surface p-4 text-xs text-ink shadow-2xl md:bottom-4"
    >
      <p className="font-bold text-berry">
        {lang === 'fa'
          ? 'ورود و نشست به دلیل ناسازگاری پیکربندی API و وب غیرفعال است.'
          : lang === 'sv'
            ? 'Inloggning är blockerad eftersom API- och webbkonfigurationen inte matchar.'
            : 'Sign-in is blocked because the API and web deployment do not match.'}
      </p>
      <p className="mt-1 break-words" dir="ltr">
        {message}
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-2 rounded-lg border border-line px-3 py-1.5 font-semibold hover:bg-raised"
      >
        {lang === 'fa' ? 'تلاش دوباره' : lang === 'sv' ? 'Försök igen' : 'Retry'}
      </button>
    </div>
  );
}
