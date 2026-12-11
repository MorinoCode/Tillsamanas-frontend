'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle, AlertTriangle, RefreshCw, ArrowRight, ArrowLeft } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { authHref, localizedHref } from '@/lib/routes';
import type { Language } from '@/lib/i18n';
import { BrandMark } from '@/components/ui/BrandMark';

const COPY: Record<Language, {
  heading: string;
  checking: string;
  success: string;
  invalid: string;
  missing: string;
  error: string;
  signIn: string;
  events: string;
}> = {
  fa: {
    heading: 'تأیید ایمیل',
    checking: 'در حال بررسی لینک…',
    success: 'ایمیل شما تأیید شد. نشان «تأییدشده» حالا واقعی است.',
    invalid: 'این لینک معتبر یا منقضی شده است.',
    missing: 'لینک تأیید در آدرس پیدا نشد.',
    error: 'ارتباط با سرور برقرار نشد. لینک را دوباره باز کنید.',
    signIn: 'ورود به حساب',
    events: 'دیدن رویدادها',
  },
  sv: {
    heading: 'Bekräfta e-post',
    checking: 'Kontrollerar länken…',
    success: 'Din e-post är bekräftad. Märket »verifierad« är nu sant.',
    invalid: 'Länken är ogiltig eller har gått ut.',
    missing: 'Ingen bekräftelselänk hittades i adressen.',
    error: 'Kunde inte nå servern. Öppna länken igen.',
    signIn: 'Logga in',
    events: 'Se evenemang',
  },
  en: {
    heading: 'Verify email',
    checking: 'Checking the link…',
    success: 'Your email is confirmed. The “verified” badge is now true.',
    invalid: 'This link is invalid or has expired.',
    missing: 'No verification link was found in the address.',
    error: 'Could not reach the server. Open the link again.',
    signIn: 'Sign in',
    events: 'See events',
  },
};

export function VerifyEmailView() {
  const { lang, isAuthenticated, refreshCurrentUser } = useApp();
  const copy = COPY[lang];
  const isRtl = lang === 'fa';
  const [state, setState] = useState<
    'checking' | 'success' | 'invalid' | 'missing' | 'error'
  >('checking');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (!token) {
      setState('missing');
      return;
    }
    let cancelled = false;
    api.verifyEmail(token).then((result) => {
      if (cancelled) return;
      setState(result);
      // The member may already be signed in in this tab. Without re-reading the
      // row, the navbar/profile keep the old unverified badge until a reload.
      if (result === 'success') void refreshCurrentUser();
    });
    return () => {
      cancelled = true;
    };
  }, [refreshCurrentUser]);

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

        {state === 'success' && (
          <div role="status" className="rounded-xl border border-forest/25 bg-forest/10 p-4 text-xs leading-6 text-ink/80">
            <CheckCircle className="mx-auto mb-2 h-6 w-6 text-forest" aria-hidden="true" />
            {copy.success}
          </div>
        )}

        {(state === 'invalid' || state === 'missing' || state === 'error') && (
          <div role="alert" className="rounded-xl border border-berry/20 bg-berry/10 p-4 text-xs leading-6 text-berry">
            <AlertTriangle className="mx-auto mb-2 h-6 w-6" aria-hidden="true" />
            {state === 'invalid' ? copy.invalid : state === 'missing' ? copy.missing : copy.error}
          </div>
        )}

        <Link
          href={isAuthenticated ? localizedHref(lang, '/events') : authHref(lang, 'login')}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink"
        >
          {isAuthenticated ? copy.events : copy.signIn}
          {isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
        </Link>
      </div>
    </div>
  );
}
