'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { ArrowRight, RefreshCw, CheckCircle, Mail, Lock } from '@/components/icons';
import { BrandMark } from '@/components/ui/BrandMark';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { api } from '@/lib/api';
import { isValidEmail } from '@/lib/email';
import { authHref, localizedHref } from '@/lib/routes';
import type { Language } from '@/lib/i18n';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';

const COPY: Record<Language, {
  subtitle: string;
  emailRequired: string;
  emailInvalid: string;
  passwordShort: string;
  nameRequired: string;
  nameShort: string;
  ageInvalid: string;
  createFailed: string;
  networkError: string;
  accountSuspended: string;
  rateLimited: string;
  emailTaken: string;
  guidelinesOutdated: string;
  passwordHint: string;
  namePlaceholder: string;
  haveAccount: string;
  signIn: string;
}> = {
  fa: {
    subtitle: 'عضویت رسمی در جامعه ایرانیان مقیم سوئد (Tillsamanas)',
    emailRequired: 'پست الکترونیک وارد کنید.',
    emailInvalid: 'آدرس ایمیل معتبر نیست.',
    passwordShort: 'رمز عبور باید حداقل ۸ کاراکتر باشد.',
    nameRequired: 'نام و نام‌خانوادگی وارد کنید.',
    nameShort: 'نام باید حداقل ۲ کاراکتر باشد.',
    ageInvalid: 'سن باید بین ۱۶ تا ۹۹ سال باشد.',
    createFailed: 'خطا در ایجاد حساب کاربری.',
    networkError: 'ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
    accountSuspended:
      'این حساب تعلیق شده است. ایمیل این حساب را برای لینک درخواست بازبینی بررسی کنید.',
    rateLimited: 'تلاش‌های زیادی انجام شد. کمی بعد دوباره تلاش کنید.',
    emailTaken: 'حسابی با این ایمیل وجود دارد. وارد شوید.',
    guidelinesOutdated:
      'قواعد جامعه تغییر کرده است. صفحه را دوباره بارگذاری کنید و نسخهٔ تازه را بخوانید.',
    passwordHint: 'حداقل ۸ کاراکتر',
    namePlaceholder: 'مثال: پارسا صادقی',
    haveAccount: 'قبلاً ثبت‌نام کرده‌اید؟',
    signIn: 'وارد شوید',
  },
  sv: {
    subtitle: 'Gå med i nätverket för iranier som bor i Sverige.',
    emailRequired: 'Ange din e-postadress.',
    emailInvalid: 'Ogiltig e-postadress.',
    passwordShort: 'Lösenordet måste vara minst 8 tecken.',
    nameRequired: 'Ange ditt för- och efternamn.',
    nameShort: 'Namnet måste vara minst 2 tecken.',
    ageInvalid: 'Åldern måste vara mellan 16 och 99.',
    createFailed: 'Det gick inte att skapa kontot.',
    networkError: 'Kunde inte nå servern. Kontrollera anslutningen och försök igen.',
    accountSuspended:
      'Kontot är avstängt. Kontrollera kontots e-post för en länk till omprövning.',
    rateLimited: 'För många försök. Försök igen om en stund.',
    emailTaken: 'Det finns redan ett konto med den här adressen. Logga in.',
    guidelinesOutdated:
      'Gemenskapsreglerna har ändrats. Ladda om sidan och läs den aktuella versionen.',
    passwordHint: 'Minst 8 tecken',
    namePlaceholder: 't.ex. Parsa Sadeghi',
    haveAccount: 'Har du redan ett konto?',
    signIn: 'Logga in',
  },
  en: {
    subtitle: 'Join the Iranian community network in Sweden.',
    emailRequired: 'Please enter your email.',
    emailInvalid: 'Invalid email address.',
    passwordShort: 'Password must be at least 8 characters.',
    nameRequired: 'Please enter your full name.',
    nameShort: 'Name must be at least 2 characters.',
    ageInvalid: 'Age must be between 16 and 99.',
    createFailed: 'Failed to create account.',
    networkError: 'Could not reach the server. Check your connection and try again.',
    accountSuspended:
      'This account is suspended. Check the account email for a review link.',
    rateLimited: 'Too many attempts. Try again in a moment.',
    emailTaken: 'An account with this email already exists. Sign in instead.',
    guidelinesOutdated:
      'The community guidelines changed. Reload the page and read the current version.',
    passwordHint: 'At least 8 characters',
    namePlaceholder: 'e.g. Parsa Sadeghi',
    haveAccount: 'Already have an account?',
    signIn: 'Sign in',
  },
};

export function RegisterView() {
  const router = useRouter();
  const { lang, t, isAuthenticated, isAuthLoading, handleAuthSuccess, isOnboarding } = useApp();
  const copy = COPY[lang];
  const eventsHref = localizedHref(lang, '/events');

  React.useEffect(() => {
    if (!isAuthLoading && isAuthenticated && !isOnboarding) {
      router.replace(eventsHref);
    }
  }, [isAuthenticated, isAuthLoading, isOnboarding, router, eventsHref]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [acceptedGuidelines, setAcceptedGuidelines] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMsg(copy.emailRequired);
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMsg(copy.emailInvalid);
      return;
    }
    if (!password || password.length < 8) {
      setErrorMsg(copy.passwordShort);
      return;
    }
    if (!fullName.trim()) {
      setErrorMsg(copy.nameRequired);
      return;
    }
    if (fullName.trim().length < 2) {
      setErrorMsg(copy.nameShort);
      return;
    }
    const ageNumber = Number(age);
    if (!Number.isInteger(ageNumber) || ageNumber < 16 || ageNumber > 99) {
      setErrorMsg(copy.ageInvalid);
      return;
    }
    if (!acceptedGuidelines) {
      setErrorMsg(
        lang === 'fa'
          ? 'برای ساخت حساب، قواعد جامعه را بپذیرید.'
          : lang === 'sv'
            ? 'Du måste godkänna gemenskapsreglerna för att skapa ett konto.'
            : 'You must accept the community guidelines to create an account.'
      );
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);

    const res = await api.register({
      email: email.trim(),
      password,
      name: fullName.trim(),
      age: ageNumber,
      lang,
      acceptGuidelines: true,
      guidelinesVersion: COMMUNITY_GUIDELINES_VERSION,
    });
    setIsLoading(false);
    if (res) {
      await handleAuthSuccess(res.user, res.token, res.isNewUser);
    } else {
      const failure = api.getAuthError();
      setErrorMsg(
        api.getAuthTransportError() ||
          (failure?.code === 'network'
            ? copy.networkError
            : failure?.code === 'ACCOUNT_SUSPENDED'
              ? copy.accountSuspended
              : failure?.code === 'GUIDELINES_OUTDATED'
                ? copy.guidelinesOutdated
                : failure?.status === 429
                  ? copy.rateLimited
                  : failure?.status === 409
                    ? copy.emailTaken
                    : copy.createFailed)
      );
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8">
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center">
            <BrandMark className="h-12 w-12" />
          </div>
          <h1 className="text-xl font-bold text-ink mb-1">{t.register}</h1>
          <p className="text-xs text-ink/70">{copy.subtitle}</p>
        </div>

        {errorMsg && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-berry/10 border border-berry/20 text-berry text-xs">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label htmlFor="register-email" className="block text-xs font-medium text-ink/75 mb-1.5">
              {t.email}
            </label>
            <div className="flex gap-2" dir="ltr">
              <Mail className="w-4 h-4 text-ink/70 shrink-0 mt-0.5" aria-hidden="true" />
              <input
                id="register-email"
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
            <label htmlFor="register-password" className="block text-xs font-medium text-ink/75 mb-1.5">
              {t.password}
            </label>
            <div className="flex gap-2" dir="ltr">
              <Lock className="w-4 h-4 text-ink/70 shrink-0 mt-0.5" aria-hidden="true" />
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1 px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink placeholder-ink/65 focus:border-saffron outline-none"
                required
                minLength={8}
                aria-describedby="register-password-hint"
              />
            </div>
            <p id="register-password-hint" className="text-[10px] text-ink/70 mt-1">
              {copy.passwordHint}
            </p>
          </div>

          <div>
            <label htmlFor="register-name" className="block text-xs font-medium text-ink/75 mb-1.5">
              {t.fullName}
            </label>
            <input
              id="register-name"
              type="text"
              required
              autoComplete="name"
              minLength={2}
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={copy.namePlaceholder}
              className="w-full px-3 py-2 bg-raised border border-line rounded-xl text-xs text-ink focus:border-saffron outline-none"
            />
          </div>

          <div>
            <label htmlFor="register-age" className="block text-xs font-medium text-ink/75 mb-1.5">
              {lang === 'fa' ? 'سن' : lang === 'sv' ? 'Ålder' : 'Age'}
            </label>
            <input
              id="register-age"
              type="number"
              inputMode="numeric"
              required
              min={16}
              max={99}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full px-3 py-2 bg-raised border border-line rounded-xl text-xs text-ink focus:border-saffron outline-none"
            />
          </div>

          <label className="flex items-start gap-2 rounded-xl border border-line bg-raised p-3 text-[11px] leading-5 text-ink/75">
            <input
              type="checkbox"
              checked={acceptedGuidelines}
              onChange={(e) => setAcceptedGuidelines(e.target.checked)}
              className="mt-1 h-3.5 w-3.5 shrink-0 accent-brand"
              required
            />
            <span>
              {lang === 'fa' ? (
                <>
                  <a
                    href={localizedHref(lang, '/guidelines')}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-brand hover:underline"
                  >
                    قواعد جامعه
                  </a>{' '}
                  (نسخه {COMMUNITY_GUIDELINES_VERSION}) را خوانده‌ام و می‌پذیرم.
                </>
              ) : lang === 'sv' ? (
                <>
                  Jag har läst och godkänner{' '}
                  <a
                    href={localizedHref(lang, '/guidelines')}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-brand hover:underline"
                  >
                    gemenskapsreglerna
                  </a>{' '}
                  (version {COMMUNITY_GUIDELINES_VERSION}).
                </>
              ) : (
                <>
                  I have read and accept the{' '}
                  <a
                    href={localizedHref(lang, '/guidelines')}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-brand hover:underline"
                  >
                    community guidelines
                  </a>{' '}
                  (version {COMMUNITY_GUIDELINES_VERSION}).
                </>
              )}
            </span>
          </label>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full min-h-11 py-3 rounded-xl btn-primary text-ink text-xs font-bold shadow-md shadow-ink/10 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <CheckCircle className="w-4 h-4" aria-hidden="true" />
                <span>{t.register}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>

          <SocialAuthButtons
            mode="register"
            lang={lang}
            acceptGuidelines={acceptedGuidelines}
            disabled={isLoading}
            onSuccess={(user, token, isNewUser) => {
              void handleAuthSuccess(user, token, isNewUser);
            }}
            onError={setErrorMsg}
          />
        </form>

        <div className="mt-6 pt-5 border-t border-line text-center text-xs text-ink/70">
          {copy.haveAccount}{' '}
          <Link href={authHref(lang, 'login')} className="text-brand font-bold hover:underline">
            {copy.signIn}
          </Link>
          <div className="mt-3 text-[11px] text-ink/60">
            <Link href={localizedHref(lang, '/terms')} className="underline hover:text-brand">
              {lang === 'fa' ? 'شرایط استفاده' : lang === 'sv' ? 'Användarvillkor' : 'Terms of Service'}
            </Link>
            {' · '}
            <Link href={localizedHref(lang, '/privacy')} className="underline hover:text-brand">
              {t.privacy}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
