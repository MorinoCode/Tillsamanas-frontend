'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { Modal } from '@/components/ui/Modal';
import { MfaChallenge } from '@/components/auth/MfaChallenge';
import { User } from '@/lib/types';
import { DICTIONARY, Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import { isValidEmail } from '@/lib/email';
import { authHref, localizedHref } from '@/lib/routes';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';

const COPY: Record<
  Language,
  {
    emailRequired: string;
    emailInvalid: string;
    passwordRequired: string;
    passwordShort: string;
    nameRequired: string;
    ageInvalid: string;
    guidelinesRequired: string;
    createFailed: string;
    loginInvalid: string;
    accountSuspended: string;
    rateLimited: string;
    emailTaken: string;
    close: string;
    atLeast8: string;
    registerIntro: string;
    loginIntro: string;
    namePlaceholder: string;
  }
> = {
  fa: {
    emailRequired: 'لطفاً پست الکترونیک خود را وارد کنید',
    emailInvalid: 'آدرس ایمیل معتبر نیست',
    passwordRequired: 'لطفاً رمز عبور خود را وارد کنید',
    passwordShort: 'رمز عبور باید حداقل ۸ کاراکتر باشد',
    nameRequired: 'لطفاً نام خود را وارد کنید',
    ageInvalid: 'سن باید بین ۱۶ تا ۹۹ سال باشد.',
    guidelinesRequired: 'برای ساخت حساب، قواعد جامعه را بپذیرید.',
    createFailed: 'خطا در ایجاد حساب کاربری',
    loginInvalid: 'ایمیل یا رمز عبور نادرست است',
            accountSuspended:
          'این حساب تعلیق شده است. ایمیل این حساب را برای لینک درخواست بازبینی بررسی کنید.',
    rateLimited: 'تلاش‌های زیادی انجام شد. کمی بعد دوباره تلاش کنید.',
    emailTaken: 'حسابی با این ایمیل وجود دارد. وارد شوید.',
    close: 'بستن',
    atLeast8: 'حداقل ۸ کاراکتر',
    registerIntro: 'حساب کاربری جدید بسازید و به جامعه بپیوندید.',
    loginIntro: 'با استفاده از پست الکترونیک وارد حساب خود شوید.',
    namePlaceholder: 'مثال: نیلوفر رضایی',
  },
  sv: {
    emailRequired: 'Ange din e-postadress.',
    emailInvalid: 'Ogiltig e-postadress.',
    passwordRequired: 'Ange ditt lösenord.',
    passwordShort: 'Lösenordet måste vara minst 8 tecken.',
    nameRequired: 'Ange ditt namn.',
    ageInvalid: 'Åldern måste vara mellan 16 och 99.',
    guidelinesRequired: 'Du måste godkänna gemenskapsreglerna.',
    createFailed: 'Det gick inte att skapa kontot.',
    loginInvalid: 'Fel e-postadress eller lösenord.',
            accountSuspended:
          'Kontot är avstängt. Kontrollera kontots e-post för en länk till omprövning.',
    rateLimited: 'För många försök. Försök igen om en stund.',
    emailTaken: 'Det finns redan ett konto med den här adressen. Logga in.',
    close: 'Stäng',
    atLeast8: 'Minst 8 tecken',
    registerIntro: 'Skapa ett nytt konto och gå med i gemenskapen.',
    loginIntro: 'Logga in med din e-postadress.',
    namePlaceholder: 't.ex. Niloufar Rezaei',
  },
  en: {
    emailRequired: 'Please enter your email address',
    emailInvalid: 'Invalid email address',
    passwordRequired: 'Please enter your password',
    passwordShort: 'Password must be at least 8 characters',
    nameRequired: 'Please enter your name',
    ageInvalid: 'Age must be between 16 and 99.',
    guidelinesRequired: 'You must accept the community guidelines.',
    createFailed: 'Failed to create account',
    loginInvalid: 'Invalid email or password',
            accountSuspended:
          'This account is suspended. Check the account email for a review link.',
    rateLimited: 'Too many attempts. Try again in a moment.',
    emailTaken: 'An account with this email already exists. Sign in instead.',
    close: 'Close',
    atLeast8: 'At least 8 characters',
    registerIntro: 'Create a new account and join the community.',
    loginIntro: 'Sign in with your email address.',
    namePlaceholder: 'e.g. Niloufar Rezaei',
  },
};

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User, token: string, isNewUser?: boolean) => void;
  lang: Language;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  lang,
  initialMode = 'login',
}) => {
  const t = DICTIONARY[lang];
  const copy = COPY[lang];
  const isRtl = lang === 'fa';

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [acceptedGuidelines, setAcceptedGuidelines] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mfaChallenge, setMfaChallenge] = useState<import('@/lib/api-client/auth').MfaChallengePayload | null>(null);

  // Never keep a typed password around after the dialog is dismissed.
  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setErrorMessage(null);
      setMfaChallenge(null);
    }
  }, [isOpen]);

  // The modal stays mounted, so opening it for "register" after a previous
  // "login" must switch the visible form, not only the first time.
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMessage(null);
      setAcceptedGuidelines(false);
      setMfaChallenge(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const authFailureMessage = (fallback: string) => {
    const transport = api.getAuthTransportError();
    if (transport) return transport;
    const failure = api.getAuthError();
    if (failure?.code === 'ACCOUNT_SUSPENDED') return copy.accountSuspended;
    if (failure?.status === 429) return copy.rateLimited;
    if (failure?.status === 409) return copy.emailTaken;
    return fallback;
  };

  const handleRegister = async () => {
    if (!email.trim()) {
      setErrorMessage(copy.emailRequired);
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMessage(copy.emailInvalid);
      return;
    }
    if (!password || password.length < 8) {
      setErrorMessage(copy.passwordShort);
      return;
    }
    if (!fullName.trim()) {
      setErrorMessage(copy.nameRequired);
      return;
    }
    const ageNumber = Number(age);
    if (!Number.isInteger(ageNumber) || ageNumber < 16 || ageNumber > 99) {
      setErrorMessage(copy.ageInvalid);
      return;
    }

    if (!acceptedGuidelines) {
      setErrorMessage(copy.guidelinesRequired);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const result = await api.register({
      email: email.trim(),
      password,
      name: fullName.trim(),
      age: ageNumber,
      lang,
      acceptGuidelines: true,
    });
    setIsLoading(false);

    if (result) {
      // Registration is the only path that needs onboarding: without this flag
      // the modal created a member who was never asked for city or interests.
      onSuccess(result.user, result.token, result.isNewUser);
      onClose();
    } else {
      setErrorMessage(authFailureMessage(copy.createFailed));
    }
  };

  const handleLogin = async () => {
    if (!email.trim()) {
      setErrorMessage(copy.emailRequired);
      return;
    }
    if (!password) {
      setErrorMessage(copy.passwordRequired);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const result = await api.login({ email: email.trim(), password });
    setIsLoading(false);

    if (result) {
      if ('mfaRequired' in result) {
        setMfaChallenge(result);
        return;
      }
      onSuccess(result.user, result.token);
      onClose();
    } else {
      setErrorMessage(authFailureMessage(copy.loginInvalid));
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isLoading) return;
    if (mode === 'register') void handleRegister();
    else void handleLogin();
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMessage(null);
    setMfaChallenge(null);
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      // The dialog is "Sign in" / "Create account", not the product name; a
      // screen reader should hear what the dialog is for.
      label={mode === 'login' ? t.login : t.register}
      overlayClassName="animate-fade-in"
      panelClassName="my-8 max-w-md overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-line bg-raised p-5">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" />
          <div>
            <h3 className="text-sm font-bold text-ink">{t.appName}</h3>
            <p className="text-[11px] text-brand">{t.tagline}</p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label={copy.close}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/5 text-ink/75 transition hover:bg-ink/10 hover:text-ink"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Selector Tabs */}
      <div className="flex border-b border-line bg-paper">
        <button
          type="button"
          onClick={() => switchMode('login')}
          className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 border-b-2 py-3 text-xs font-bold transition ${
            mode === 'login'
              ? 'border-brand bg-brand-wash/40 text-brand'
              : 'border-transparent text-ink/70 hover:text-ink'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>{t.login}</span>
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 border-b-2 py-3 text-xs font-bold transition ${
            mode === 'register'
              ? 'border-brand bg-brand-wash/40 text-brand'
              : 'border-transparent text-ink/70 hover:text-ink'
          }`}
        >
          <UserIcon className="w-3.5 h-3.5" />
          <span>{t.register}</span>
        </button>
      </div>

      {/* Body */}
      <div className="max-h-[75vh] overflow-y-auto p-5">
        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-berry/20 bg-berry/10 p-3 text-xs leading-relaxed text-berry"
          >
            {errorMessage}
          </div>
        )}

        {mfaChallenge ? (
          <MfaChallenge
            challenge={mfaChallenge}
            lang={lang}
            onSuccess={(user, token) => {
              onSuccess(user, token);
              onClose();
            }}
          />
        ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div>
            <h4 className="mb-1 text-base font-bold text-ink">
              {mode === 'login' ? t.login : t.register}
            </h4>
            <p className="text-xs text-ink/70">
              {mode === 'register' ? copy.registerIntro : copy.loginIntro}
            </p>
          </div>

          <div>
            <label htmlFor="auth-modal-email" className="mb-1.5 block text-xs font-medium text-ink/75">
              {t.email}
            </label>
            <div className="flex gap-2" dir="ltr">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink/70" />
              <input
                id="auth-modal-email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 rounded-xl border border-line bg-raised px-3.5 py-2.5 font-mono text-sm text-ink outline-none placeholder-ink/65 transition focus:border-brand"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-modal-password"
              className="mb-1.5 block text-xs font-medium text-ink/75"
            >
              {t.password}
            </label>
            <div className="flex gap-2" dir="ltr">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink/70" />
              <input
                id="auth-modal-password"
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1 rounded-xl border border-line bg-raised px-3.5 py-2.5 font-mono text-sm text-ink outline-none placeholder-ink/65 transition focus:border-brand"
              />
            </div>
            {mode === 'login' && (
              <div className="text-end">
                <Link
                  href={authHref(lang, 'forgot')}
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center text-[11px] font-semibold text-brand hover:underline"
                >
                  {lang === 'fa'
                    ? 'رمز را فراموش کرده‌اید؟'
                    : lang === 'sv'
                      ? 'Glömt lösenordet?'
                      : 'Forgot your password?'}
                </Link>
              </div>
            )}
            <p className="mt-1 text-[10px] text-ink/70">
              {copy.atLeast8}
            </p>
          </div>

          {mode === 'register' && (
            <label className="flex items-start gap-2 rounded-xl border border-line bg-raised p-2.5 text-[11px] leading-5 text-ink/75">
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
                    (نسخه {COMMUNITY_GUIDELINES_VERSION}) را می‌پذیرم.
                  </>
                ) : lang === 'sv' ? (
                  <>
                    Jag godkänner{' '}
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
                    I accept the{' '}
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
          )}

          {mode === 'register' && (
            <div className="grid grid-cols-[1fr_5.5rem] gap-3">
              <div>
                <label htmlFor="auth-modal-name" className="mb-1.5 block text-xs font-medium text-ink/75">
                  {t.fullName}
                </label>
                <input
                  id="auth-modal-name"
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={copy.namePlaceholder}
                  className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-xs text-ink outline-none placeholder-ink/65 transition focus:border-brand"
                />
              </div>
              <div>
                <label htmlFor="auth-modal-age" className="mb-1.5 block text-xs font-medium text-ink/75">
                  {lang === 'fa' ? 'سن' : lang === 'sv' ? 'Ålder' : 'Age'}
                </label>
                <input
                  id="auth-modal-age"
                  type="number"
                  inputMode="numeric"
                  min={16}
                  max={99}
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-xs text-ink outline-none placeholder-ink/65 transition focus:border-brand"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            aria-busy={isLoading}
            className="btn-primary flex min-h-11 w-full items-center justify-center gap-2 py-3 text-xs disabled:opacity-50"
          >
            {isLoading ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>{mode === 'register' ? t.register : t.login}</span>
                {isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
              </>
            )}
          </button>
        </form>
        )}
      </div>
    </Modal>
  );
};
