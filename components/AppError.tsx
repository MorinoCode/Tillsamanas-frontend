'use client';

import React, { startTransition, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AlertTriangle, RotateCcw } from '@/components/icons';
import type { Language } from '@/lib/i18n';
import { localeFromPathname, localizedHref } from '@/lib/routes';
import { captureClientException } from '@/lib/sentry';

const COPY: Record<Language, { title: string; body: string; retry: string; home: string }> = {
  fa: {
    title: 'یک چیزی درست کار نکرد',
    body: 'صفحه را دوباره امتحان کن. اگر باز هم تکرار شد، چند دقیقه بعد برگرد.',
    retry: 'تلاش دوباره',
    home: 'بازگشت به خانه',
  },
  sv: {
    title: 'Något gick fel',
    body: 'Försök igen. Om det fortsätter att hända, kom tillbaka om några minuter.',
    retry: 'Försök igen',
    home: 'Till startsidan',
  },
  en: {
    title: 'Something went wrong',
    body: 'Try again — if it keeps happening, come back in a few minutes.',
    retry: 'Retry',
    home: 'Back to home',
  },
};

/**
 * Route-level error boundary, owned by each root layout. Without it a failed
 * chunk or an exception during render dropped the visitor on Next's built-in
 * error screen with no way back into the product. It reads the language from the
 * URL so a crash on `/sv/...` stays Swedish and links home to `/sv`.
 */
export function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  // `reset` alone renders again with the same server data, so a crash caused by
  // that data would repeat; the refresh fetches it anew in the same transition.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  useEffect(() => {
    // Server digests are the only way to correlate a client crash with the
    // server log; the message itself may contain user data, so it stays out.
    console.error('[route error]', error.digest ?? 'no-digest');
    captureClientException(error);
  }, [error]);

  const lang = localeFromPathname(usePathname());
  const copy = COPY[lang];

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-[12px] border border-berry/25 bg-berry/10 text-berry">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </span>
      <h1 className="display mt-5 text-2xl text-ink">{copy.title}</h1>
      <p className="mt-3 text-sm leading-7 text-ink/70">{copy.body}</p>
      {error.digest && (
        <p className="mt-3 text-[11px] font-semibold uppercase tracking-stamp text-ink/65">
          {error.digest}
        </p>
      )}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button onClick={retry} className="btn-primary px-5 py-2.5 text-xs">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>{copy.retry}</span>
        </button>
        <Link href={localizedHref(lang, '/')} className="btn-ghost px-5 py-2.5 text-xs">
          {copy.home}
        </Link>
      </div>
    </div>
  );
}
