'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle, AlertTriangle, RefreshCw, ArrowRight } from '@/components/icons';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { authHref } from '@/lib/routes';
import type { Language } from '@/lib/i18n';
import { BrandMark } from '@/components/ui/BrandMark';

const COPY: Record<Language, {
  heading: string;
  checking: string;
  pending: string;
  changed: string;
  invalid: string;
  error: string;
  signIn: string;
}> = {
  fa: {
    heading: 'تأیید تغییر ایمیل',
    checking: 'در حال بررسی لینک…',
    pending: 'یک طرف تأیید شد. لینک ارسال‌شده به آدرس دیگر را باز کنید تا تغییر کامل شود.',
    changed: 'ایمیل حساب تغییر کرد و همهٔ نشست‌ها بسته شدند. با آدرس جدید وارد شوید.',
    invalid: 'این لینک معتبر، منقضی یا قبلاً استفاده شده است.',
    error: 'ارتباط با سرور برقرار نشد. لینک را دوباره باز کنید.',
    signIn: 'ورود به حساب',
  },
  sv: {
    heading: 'Bekräfta e-postbyte',
    checking: 'Kontrollerar länken…',
    pending: 'En sida är bekräftad. Öppna länken som skickades till den andra adressen för att slutföra bytet.',
    changed: 'Kontots e-post har ändrats och alla sessioner stängdes. Logga in med den nya adressen.',
    invalid: 'Länken är ogiltig, har gått ut eller har redan använts.',
    error: 'Kunde inte nå servern. Öppna länken igen.',
    signIn: 'Logga in',
  },
  en: {
    heading: 'Confirm email change',
    checking: 'Checking the link…',
    pending: 'One side is confirmed. Open the link sent to the other address to finish the change.',
    changed: 'The account email changed and every session was signed out. Sign in with the new address.',
    invalid: 'This link is invalid, expired, or has already been used.',
    error: 'Could not reach the server. Open the link again.',
    signIn: 'Sign in',
  },
};

export function EmailChangeView() {
  const { lang, handleSessionEnded } = useApp();
  const copy = COPY[lang];
  const handleSessionEndedRef = useRef(handleSessionEnded);
  handleSessionEndedRef.current = handleSessionEnded;
  const [state, setState] = useState<
    'checking' | 'pending' | 'changed' | 'invalid' | 'error'
  >('checking');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (!token) {
      setState('invalid');
      return;
    }
    let cancelled = false;
    api.confirmEmailChange(token).then((result) => {
      if (cancelled) return;
      if (result === 'changed') {
        // The server signed every session out; this browser must follow.
        api.clearSession();
        handleSessionEndedRef.current();
      }
      setState(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center">
          <BrandMark className="h-12 w-12" />
        </div>
        <h1 className="text-xl font-bold text-ink mb-4">{copy.heading}</h1>

        {state === 'checking' && (
          <p role="status" className="flex items-center justify-center gap-2 text-xs text-brand">
            <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            {copy.checking}
          </p>
        )}

        {state === 'pending' && (
          <div role="status" className="rounded-xl border border-saffron/30 bg-saffron/10 p-4 text-xs leading-6 text-ink/80">
            <CheckCircle className="mx-auto mb-2 h-6 w-6 text-saffron" aria-hidden="true" />
            {copy.pending}
          </div>
        )}

        {state === 'changed' && (
          <div role="status" className="rounded-xl border border-forest/25 bg-forest/10 p-4 text-xs leading-6 text-ink/80">
            <CheckCircle className="mx-auto mb-2 h-6 w-6 text-forest" aria-hidden="true" />
            {copy.changed}
          </div>
        )}

        {(state === 'invalid' || state === 'error') && (
          <div role="alert" className="rounded-xl border border-berry/20 bg-berry/10 p-4 text-xs leading-6 text-berry">
            <AlertTriangle className="mx-auto mb-2 h-6 w-6" aria-hidden="true" />
            {state === 'invalid' ? copy.invalid : copy.error}
          </div>
        )}

        <Link
          href={authHref(lang, 'login')}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink"
        >
          {copy.signIn}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
