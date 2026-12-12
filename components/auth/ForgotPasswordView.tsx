'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowRight, ArrowLeft, RefreshCw, CheckCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { isValidEmail } from '@/lib/email';
import { authHref } from '@/lib/routes';
import type { Language } from '@/lib/i18n';
import { BrandMark } from '@/components/ui/BrandMark';

const COPY: Record<Language, {
  heading: string;
  subtitle: string;
  submit: string;
  sent: string;
  back: string;
  emailRequired: string;
  emailInvalid: string;
  rate: string;
  failed: string;
}> = {
  fa: {
    heading: 'بازیابی رمز عبور',
    subtitle: 'آدرس ایمیل حساب را وارد کنید تا لینک تازه برایتان ارسال شود.',
    submit: 'ارسال لینک بازیابی',
    sent: 'اگر این ایمیل حسابی داشته باشد، لینک بازیابی برایش ارسال شد. صندوق ورودی (و هرزنامه) را ببینید.',
    back: 'بازگشت به ورود',
    emailRequired: 'پست الکترونیک وارد کنید.',
    emailInvalid: 'آدرس ایمیل معتبر نیست.',
    rate: 'درخواست‌های بازیابی زیادی فرستاده شد. کمی صبر کنید و سپس دوباره تلاش کنید.',
    failed: 'ارسال درخواست ناموفق بود. دوباره تلاش کنید.',
  },
  sv: {
    heading: 'Återställ lösenordet',
    subtitle: 'Ange kontots e-postadress så skickar vi en ny länk.',
    submit: 'Skicka återställningslänk',
    sent: 'Om adressen har ett konto har en länk skickats. Kontrollera inkorgen och skräpposten.',
    back: 'Tillbaka till inloggning',
    emailRequired: 'Ange din e-postadress.',
    emailInvalid: 'Ogiltig e-postadress.',
    rate: 'För många återställningsförfrågningar. Vänta en stund och försök igen.',
    failed: 'Det gick inte att skicka begäran. Försök igen.',
  },
  en: {
    heading: 'Reset your password',
    subtitle: 'Enter the account email and we will send a fresh link.',
    submit: 'Send reset link',
    sent: 'If that address has an account, a reset link is on its way. Check your inbox and spam folder.',
    back: 'Back to sign in',
    emailRequired: 'Please enter your email.',
    emailInvalid: 'Invalid email address.',
    rate: 'Too many reset requests. Wait a moment, then try again.',
    failed: 'Could not send the request. Please try again.',
  },
};

export function ForgotPasswordView() {
  const { lang, t } = useApp();
  const copy = COPY[lang];
  const isRtl = lang === 'fa';
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError(copy.emailRequired);
      return;
    }
    if (!isValidEmail(email)) {
      setError(copy.emailInvalid);
      return;
    }
    setIsLoading(true);
    setError(null);
    const ok = await api.forgotPassword(email.trim(), lang);
    setIsLoading(false);
    if (ok) setSent(true);
    else
      setError(
        api.isRateLimited('/auth/forgot-password') ? copy.rate : copy.failed
      );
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

        {sent ? (
          <div role="status" className="rounded-xl border border-forest/25 bg-forest/10 p-4 text-xs leading-6 text-ink/80">
            <CheckCircle className="mb-2 h-5 w-5 text-forest" aria-hidden="true" />
            {copy.sent}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div role="alert" className="rounded-xl border border-berry/20 bg-berry/10 p-3 text-xs text-berry">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-medium text-ink/75 mb-1.5">
                {t.email}
              </label>
              <div className="flex gap-2" dir="ltr">
                <Mail className="w-4 h-4 text-ink/70 shrink-0 mt-0.5" aria-hidden="true" />
                <input
                  id="forgot-email"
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
            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-11 py-3 rounded-xl btn-primary text-ink text-xs font-bold shadow-md shadow-ink/10 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <span>{copy.submit}</span>
                  {isRtl ? <ArrowLeft className="w-4 h-4" aria-hidden="true" /> : <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </>
              )}
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-line text-center text-xs text-ink/70">
          <Link href={authHref(lang, 'login')} className="text-brand font-bold hover:underline">
            {copy.back}
          </Link>
        </div>
      </div>
    </div>
  );
}
