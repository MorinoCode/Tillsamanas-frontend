'use client';

import React, { useState } from 'react';
import { startAuthentication } from '@simplewebauthn/browser';
import { KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import type { MfaChallengePayload } from '@/lib/api-client/auth';
import type { Language } from '@/lib/i18n';

const COPY: Record<
  Language,
  {
    title: string;
    hint: string;
    code: string;
    recovery: string;
    useCode: string;
    verify: string;
    invalid: string;
    codeRequired: string;
    passkey: string;
    passkeyFailed: string;
  }
> = {
  fa: {
    title: 'تأیید دو مرحله‌ای',
    hint: 'کدی که برنامهٔ احراز هویت نشان می‌دهد را وارد کنید.',
    code: 'کد ۶ رقمی',
    recovery: 'از کد بازیابی استفاده کنم',
    useCode: 'استفاده از برنامهٔ احراز هویت',
    verify: 'تأیید و ورود',
    invalid: 'کد درست نیست یا منقضی شده است.',
    codeRequired: 'کد را وارد کنید.',
    passkey: 'ورود با پاسکی',
    passkeyFailed: 'پاسکی تأیید نشد. دوباره تلاش کنید یا از کد استفاده کنید.',
  },
  sv: {
    title: 'Tvåstegsverifiering',
    hint: 'Ange koden från authenticator-appen.',
    code: '6-siffrig kod',
    recovery: 'Använd en återställningskod',
    useCode: 'Använd authenticator-appen',
    verify: 'Verifiera och logga in',
    invalid: 'Koden är fel eller har gått ut.',
    codeRequired: 'Ange koden.',
    passkey: 'Logga in med passkey',
    passkeyFailed: 'Passkey kunde inte verifieras. Försök igen eller använd en kod.',
  },
  en: {
    title: 'Two-factor verification',
    hint: 'Enter the code shown in your authenticator app.',
    code: '6-digit code',
    recovery: 'Use a recovery code',
    useCode: 'Use the authenticator app',
    verify: 'Verify and sign in',
    invalid: 'That code is wrong or has expired.',
    codeRequired: 'Enter the code.',
    passkey: 'Sign in with a passkey',
    passkeyFailed: 'The passkey could not be verified. Try again or use a code.',
  },
};

interface MfaChallengeProps {
  challenge: MfaChallengePayload;
  lang: Language;
  onSuccess: (user: import('@/lib/types').User, token: string) => void | Promise<void>;
}

export function MfaChallenge({ challenge, lang, onSuccess }: MfaChallengeProps) {
  const copy = COPY[lang];
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeMethod = challenge.methods.includes('totp') || challenge.methods.includes('recovery');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) {
      setError(copy.codeRequired);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await api.verifyMfa(challenge.challengeId, code.trim());
    setBusy(false);
    if (result) await onSuccess(result.user, result.token);
    else setError(copy.invalid);
  };

  const usePasskey = async () => {
    // The button is rendered only when a passkey challenge exists.
    setBusy(true);
    setError(null);
    try {
      const response = await startAuthentication({
        optionsJSON: challenge.passkey!.options as never,
      });
      const result = await api.verifyPasskeyLogin(challenge.challengeId, response);
      setBusy(false);
      if (result) await onSuccess(result.user, result.token);
      else setError(copy.passkeyFailed);
    } catch {
      setBusy(false);
      setError(copy.passkeyFailed);
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-brand-wash text-brand">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-sm font-bold text-ink">{copy.title}</h2>
        <p className="mt-1 text-[11px] leading-5 text-ink/70">{copy.hint}</p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-berry/20 bg-berry/10 p-3 text-xs text-berry">
          {error}
        </div>
      )}

      {codeMethod && (
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label htmlFor="mfa-code" className="mb-1 block text-xs font-medium text-ink/75">
              {recovery ? copy.recovery : copy.code}
            </label>
            <input
              id="mfa-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode={recovery ? 'text' : 'numeric'}
              autoComplete={recovery ? 'one-time-code' : 'one-time-code'}
              autoFocus
              className="w-full rounded-xl border border-line bg-raised px-3.5 py-2.5 text-sm text-ink outline-none focus:border-saffron"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink disabled:opacity-50"
          >
            {busy ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
            {copy.verify}
          </button>
          {challenge.methods.includes('recovery') && (
            <button
              type="button"
              onClick={() => {
                setRecovery(!recovery);
                setCode('');
                setError(null);
              }}
              className="w-full text-center text-[11px] font-semibold text-brand hover:underline"
            >
              {recovery ? copy.useCode : copy.recovery}
            </button>
          )}
        </form>
      )}

      {challenge.passkey && (
        <button
          type="button"
          onClick={usePasskey}
          disabled={busy}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface py-3 text-xs font-bold text-ink disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4 text-brand" aria-hidden="true" />
          {copy.passkey}
        </button>
      )}
    </div>
  );
}
