'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Lock, ArrowRight, RefreshCw, CheckCircle, AlertTriangle } from '@/components/icons';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { authHref } from '@/lib/routes';
import type { Language } from '@/lib/i18n';
import { BrandMark } from '@/components/ui/BrandMark';

const COPY: Record<Language, {
  heading: string;
  subtitle: string;
  newPassword: string;
  confirm: string;
  submit: string;
  short: string;
  mismatch: string;
  invalidLink: string;
  rate: string;
  failed: string;
  done: string;
  signIn: string;
}> = {
  fa: {
    heading: 'رمز عبور تازه',
    subtitle: 'یک رمز تازه انتخاب کنید؛ همهٔ دستگاه‌ها از حساب خارج می‌شوند.',
    newPassword: 'رمز تازه',
    confirm: 'تکرار رمز',
    submit: 'ذخیرهٔ رمز تازه',
    short: 'رمز باید حداقل ۸ کاراکتر باشد.',
    mismatch: 'دو رمز یکسان نیستند.',
    invalidLink: 'این لینک معتبر یا منقضی شده است. لینک تازه بگیرید.',
    rate: 'درخواست‌های زیادی فرستاده شد. کمی صبر کنید و سپس دوباره تلاش کنید.',
    failed: 'ذخیرهٔ رمز ناموفق بود. دوباره تلاش کنید.',
    done: 'رمز تازه ذخیره شد. حالا با آن وارد شوید.',
    signIn: 'ورود با رمز تازه',
  },
  sv: {
    heading: 'Nytt lösenord',
    subtitle: 'Välj ett nytt lösenord; alla enheter loggas ut.',
    newPassword: 'Nytt lösenord',
    confirm: 'Upprepa lösenordet',
    submit: 'Spara nytt lösenord',
    short: 'Lösenordet måste vara minst 8 tecken.',
    mismatch: 'Lösenorden matchar inte.',
    invalidLink: 'Länken är ogiltig eller har gått ut. Begär en ny.',
    rate: 'För många förfrågningar. Vänta en stund och försök igen.',
    failed: 'Det gick inte att spara lösenordet. Försök igen.',
    done: 'Lösenordet är sparat. Logga in med det nya lösenordet.',
    signIn: 'Logga in',
  },
  en: {
    heading: 'New password',
    subtitle: 'Choose a new password; every device will be signed out.',
    newPassword: 'New password',
    confirm: 'Confirm password',
    submit: 'Save new password',
    short: 'Password must be at least 8 characters.',
    mismatch: 'The passwords do not match.',
    invalidLink: 'This link is invalid or expired. Request a new one.',
    rate: 'Too many requests. Wait a moment, then try again.',
    failed: 'Could not save the password. Please try again.',
    done: 'Password saved. Sign in with the new one.',
    signIn: 'Sign in',
  },
};

export function ResetPasswordView() {
  const { lang, t, handleSessionEnded } = useApp();
  const copy = COPY[lang];
  // `undefined` means "not read yet"; an empty string means the URL has no
  // token. Starting at null showed the invalid-link alert on first paint.
  const [token, setToken] = useState<string | undefined>(undefined);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Read the token from the URL on the client; the page itself stays static.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setToken(params.get('token') ?? '');
  }, []);

  const handleSubmit = async (e: React.FormEvent, activeToken: string) => {
    e.preventDefault();
    if (password.length < 8) {
      setError(copy.short);
      return;
    }
    if (password !== confirm) {
      setError(copy.mismatch);
      return;
    }
    setIsLoading(true);
    setError(null);
    const result = await api.resetPassword(activeToken, password);
    setIsLoading(false);
    if (result.success) {
      // The server consumed the token and revoked every session. Drop local
      // tokens and cached private state so this browser is honest about it.
      api.clearSession();
      handleSessionEnded();
      setDone(true);
    }
    else if (api.isRateLimited('/auth/reset-password')) setError(copy.rate);
    else setError(result.message?.includes('invalid') ? copy.invalidLink : copy.failed);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8">
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center">
            <BrandMark className="h-12 w-12" />
          </div>
          <h1 className="text-xl font-bold text-ink mb-1">{copy.heading}</h1>
          <p className="text-xs text-ink/70">{copy.subtitle}</p>
        </div>

        {done ? (
          <div role="status" className="space-y-4">
            <div className="rounded-xl border border-forest/25 bg-forest/10 p-4 text-xs leading-6 text-ink/80">
              <CheckCircle className="mb-2 h-5 w-5 text-forest" aria-hidden="true" />
              {copy.done}
            </div>
            <Link
              href={authHref(lang, 'login')}
              className="flex w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink"
            >
              {copy.signIn}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : token === undefined ? null : token === '' ? (
          // A reset URL without its token cannot submit. Showing an editable
          // form that is permanently disabled made the invalid state look
          // recoverable in place; render only the reason instead.
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-berry/20 bg-berry/10 p-3 text-xs text-berry">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.invalidLink}
          </div>
        ) : (
          <form onSubmit={(event) => handleSubmit(event, token)} className="space-y-4" noValidate>
            {error && (
              <div role="alert" className="rounded-xl border border-berry/20 bg-berry/10 p-3 text-xs text-berry">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="reset-password" className="block text-xs font-medium text-ink/75 mb-1.5">
                {copy.newPassword}
              </label>
              <div className="flex gap-2" dir="ltr">
                <Lock className="w-4 h-4 text-ink/70 shrink-0 mt-0.5" aria-hidden="true" />
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink focus:border-saffron outline-none"
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="reset-confirm" className="block text-xs font-medium text-ink/75 mb-1.5">
                {copy.confirm}
              </label>
              <div className="flex gap-2" dir="ltr">
                <Lock className="w-4 h-4 text-ink/70 shrink-0 mt-0.5" aria-hidden="true" />
                <input
                  id="reset-confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink focus:border-saffron outline-none"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading || !token}
              className="w-full min-h-11 py-3 rounded-xl btn-primary text-ink text-xs font-bold shadow-md shadow-ink/10 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <span>{copy.submit}</span>
              )}
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-line text-center text-xs text-ink/70">
          <Link href={authHref(lang, 'login')} className="text-brand font-bold hover:underline">
            {t.login}
          </Link>
        </div>
      </div>
    </div>
  );
}
