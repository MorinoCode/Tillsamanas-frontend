'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { DOCUMENT_LANG, type Language } from '@/lib/i18n';
import { localeFromPathname } from '@/lib/routes';
import { captureClientException } from '@/lib/sentry';

const COPY: Record<Language, { title: string; body: string; retry: string }> = {
  fa: {
    title: 'اپ موقتاً در دسترس نیست',
    body: 'اپ موقتاً در دسترس نیست. صفحه را دوباره بارگذاری کنید.',
    retry: 'تلاش دوباره',
  },
  sv: {
    title: 'Appen är tillfälligt otillgänglig',
    body: 'Appen är tillfälligt otillgänglig. Ladda om sidan för att försöka igen.',
    retry: 'Försök igen',
  },
  en: {
    title: 'The app is temporarily unavailable',
    body: 'Reload to try again. If it keeps happening, come back in a few minutes.',
    retry: 'Try again',
  },
};

/**
 * Only rendered when a root layout itself throws, so it brings its own
 * `<html>`/`<body>` and cannot rely on globals.css or the app shell. The
 * document language still follows the URL, so a crashed `/sv/...` page does not
 * announce itself as Persian.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The digest correlates with the server log; the raw message may contain
    // user data and must not be printed.
    console.error('[global error]', error.digest ?? 'no-digest');
    captureClientException(error);
  }, [error]);

  const lang = localeFromPathname(usePathname());
  const document_ = DOCUMENT_LANG[lang];
  const copy = COPY[lang];

  return (
    <html lang={document_.lang} dir={document_.dir}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f2f1e7',
          color: '#152420',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
          padding: '2rem',
        }}
      >
        <main style={{ maxWidth: '32rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.5rem', margin: 0 }}>{copy.title}</h1>
          <p style={{ marginTop: '0.75rem', lineHeight: 1.8, opacity: 0.75 }}>{copy.body}</p>
          <button
            onClick={reset}
            style={{
              marginTop: '1.5rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '10px',
              border: '1px solid rgba(21,36,32,0.2)',
              background: '#c98a2b',
              color: '#152420',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {copy.retry}
          </button>
        </main>
      </body>
    </html>
  );
}