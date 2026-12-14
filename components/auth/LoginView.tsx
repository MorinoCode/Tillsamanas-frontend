'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { ArrowRight, ArrowLeft, RefreshCw, Mail, Lock } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { MfaChallenge } from '@/components/auth/MfaChallenge';
import type { MfaChallengePayload } from '@/lib/api-client/auth';
import { api } from '@/lib/api';
import { authHref, localizedHref, pathWithoutLocale } from '@/lib/routes';
import type { Language } from '@/lib/i18n';

const COPY: Record<Language, {
  subtitle: string;
  emailRequired: string;
  passwordRequired: string;
  invalid: string;
  accountSuspended: string;
  rateLimited: string;
  network: string;
  noAccount: string;
  createAccount: string;
  forgot: string;
}> = {
  fa: {
    subtitle: 'ورود سریع به حساب با پست الکترونیک',
    emailRequired: 'پست الکترونیک وارد کنید.',
    passwordRequired: 'رمز عبور وارد کنید.',
    invalid: 'ایمیل یا رمز عبور نادرست است.',
    accountSuspended:
      'این حساب تعلیق شده است. ایمیل این حساب را برای لینک درخواست بازبینی بررسی کنید.',
    rateLimited: 'تلاش‌های زیادی انجام شد. کمی بعد دوباره تلاش کنید.',
    network: 'اتصال به سرور برقرار نشد. اتصال اینترنت را بررسی کنید.',
    noAccount: 'حساب کاربری ندارید؟',
    createAccount: 'ثبت‌نام کنید',
    forgot: 'رمز را فراموش کرده‌اید؟',
  },
  sv: {
    subtitle: 'Logga in med din e-postadress.',
    emailRequired: 'Ange din e-postadress.',
    passwordRequired: 'Ange ditt lösenord.',
    invalid: 'Fel e-postadress eller lösenord.',
    accountSuspended:
      'Kontot är avstängt. Kontrollera kontots e-post för en länk till omprövning.',
    rateLimited: 'För många försök. Försök igen om en stund.',
    network: 'Kunde inte nå servern. Kontrollera din anslutning.',
    noAccount: 'Har du inget konto?',
    createAccount: 'Skapa ett konto',
    forgot: 'Glömt lösenordet?',
  },
  en: {
    subtitle: 'Sign in with your email address.',
    emailRequired: 'Please enter your email.',
    passwordRequired: 'Please enter your password.',
    invalid: 'Invalid email or password.',
    accountSuspended:
      'This account is suspended. Check the account email for a review link.',
    rateLimited: 'Too many attempts. Try again in a moment.',
    network: 'Could not reach the server. Check your connection and try again.',
    noAccount: 'New to Tillsamanas?',
    createAccount: 'Create an account',
    forgot: 'Forgot your password?',
  },
};

export function LoginView() {
  const router = useRouter();
  const { lang, t, isAuthenticated, isAuthLoading, handleAuthSuccess } = useApp();
  const isRtl = lang === 'fa';
  const copy = COPY[lang];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Non-null after a correct password when the account has a confirmed factor.
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengePayload | null>(null);
  // Defaults to the same language the form is served in, so signing in from
  // `/sv/auth/login` continues to `/sv/events` instead of the Persian screen.
  // Resolve the target before the first render. A separate effect let the
  // already-signed-in effect navigate to the default /events first.
  const [redirectTo] = useState(() => {
    /* v8 ignore next -- the server render has no location */
    if (typeof window === 'undefined') return localizedHref(lang, '/events');
    const redir = new URLSearchParams(window.location.search).get('redirect');
    // A protocol-relative path (`//evil.example`) also starts with "/" and
    // would navigate off-site after login. An auth screen would loop.
    if (!redir || !redir.startsWith('/') || redir.startsWith('//') || redir.startsWith('/\\')) {
      return localizedHref(lang, '/events');
    }
    if (pathWithoutLocale(redir.split('?')[0]).startsWith('/auth/')) {
      return localizedHref(lang, '/events');
    }
    return redir;
  });

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      router.replace(redirectTo);
    }
  }, [isAuthenticated, isAuthLoading, router, redirectTo]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMsg(copy.emailRequired);
      return;
    }
    if (!password) {
      setErrorMsg(copy.passwordRequired);
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);

    const res = await api.login({ email: email.trim(), password });
    setIsLoading(false);
    if (res) {
      if ('mfaRequired' in res) {
        setMfaChallenge(res);
        return;
      }
      // The isAuthenticated effect below performs the single navigation.
      await handleAuthSuccess(res.user, res.token);
    } else {
      // A transport/capability failure is not "wrong password"; show the
      // deployment error so the user does not keep retrying a broken pair.
      const failure = api.getAuthError();
      setErrorMsg(
        api.getAuthTransportError() ||
          (failure?.code === 'network'
            ? copy.network
            : failure?.code === 'ACCOUNT_SUSPENDED'
              ? copy.accountSuspended
              : failure?.status === 429
                ? copy.rateLimited
                : copy.invalid)
      );
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8">
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center">
            <BrandMark className="h-12 w-12" />
          </div>
          <h1 className="text-xl font-bold text-ink mb-1">{t.login}</h1>
          <p className="text-xs text-ink/70">{copy.subtitle}</p>
        </div>

        {errorMsg && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-berry/10 border border-berry/20 text-berry text-xs">
            {errorMsg}
          </div>
        )}

        {mfaChallenge ? (
          <MfaChallenge
            challenge={mfaChallenge}
            lang={lang}
            onSuccess={handleAuthSuccess}
          />
        ) : (
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-ink/75 mb-1.5">
              {t.email}
            </label>
            <div className="flex gap-2" dir="ltr">
              <Mail className="w-4 h-4 text-ink/70 shrink-0 mt-0.5" aria-hidden="true" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink placeholder-ink/65 focus:border-saffron outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-ink/75 mb-1.5">
              {t.password}
            </label>
            <div className="flex gap-2" dir="ltr">
              <Lock className="w-4 h-4 text-ink/70 shrink-0 mt-0.5" aria-hidden="true" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1 px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink placeholder-ink/65 focus:border-saffron outline-none"
                required
              />
            </div>
          </div>

          <div className="text-end">
            <Link
              href={authHref(lang, 'forgot')}
              className="inline-flex min-h-11 items-center text-[11px] font-semibold text-brand hover:underline"
            >
              {copy.forgot}
            </Link>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full min-h-11 py-3 rounded-xl btn-primary text-ink text-xs font-bold shadow-md shadow-ink/10 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <span>{t.login}</span>
                {isRtl ? (
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                )}
              </>
            )}
          </button>
        </form>
        )}

        <div className="mt-6 pt-5 border-t border-line text-center text-xs text-ink/70">
          {copy.noAccount}{' '}
          <Link href={authHref(lang, 'register')} className="text-brand font-bold hover:underline">
            {copy.createAccount}
          </Link>
        </div>
      </div>
    </div>
  );
}
