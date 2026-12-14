'use client';

import React, { useState } from 'react';
import { startRegistration } from '@simplewebauthn/browser';
import { KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import type { MfaStatus, TotpEnrollment } from '@/lib/api-client/auth';
import type { Language } from '@/lib/i18n';

const COPY: Record<
  Language,
  {
    title: string;
    manage: string;
    close: string;
    on: string;
    off: string;
    notChecked: string;
    loadFailed: string;
    actionFailed: string;
    setupTotp: string;
    confirm: string;
    code: string;
    codeRequired: string;
    invalidCode: string;
    totpEnabled: string;
    addPasskey: string;
    passkeyAdded: string;
    recoveryLeft: (count: number) => string;
    secret: string;
    recoveryCodes: string;
    saveCodes: string;
    disableTitle: string;
    password: string;
    passwordRequired: string;
    disable: string;
    disabled: string;
  }
> = {
  fa: {
    title: 'تأیید دو مرحله‌ای',
    manage: 'مدیریت',
    close: 'بستن',
    on: 'روشن',
    off: 'خاموش',
    notChecked: 'هنوز بررسی نشده',
    loadFailed: 'وضعیت تأیید دو مرحله‌ای دریافت نشد.',
    actionFailed: 'این کار انجام نشد. دوباره تلاش کنید.',
    setupTotp: 'راه‌اندازی برنامهٔ احراز هویت',
    confirm: 'تأیید کد',
    code: 'کد ۶ رقمی',
    codeRequired: 'کد را وارد کنید.',
    invalidCode: 'کد درست نیست. ساعت دستگاه را بررسی کنید.',
    totpEnabled: 'برنامهٔ احراز هویت فعال شد.',
    addPasskey: 'افزودن پاسکی',
    passkeyAdded: 'پاسکی ثبت شد.',
    recoveryLeft: (count) => `${count} کد بازیابی باقی مانده است.`,
    secret: 'کلید دستی (اگر QR را نمی‌خوانید)',
    recoveryCodes: 'کدهای بازیابی؛ فقط یک‌بار نمایش داده می‌شوند',
    saveCodes: 'این کدها را در جای امن ذخیره کنید.',
    disableTitle: 'خاموش کردن تأیید دو مرحله‌ای',
    password: 'رمز عبور',
    passwordRequired: 'رمز عبور را وارد کنید.',
    disable: 'خاموش کردن',
    disabled: 'تأیید دو مرحله‌ای خاموش شد.',
  },
  sv: {
    title: 'Tvåstegsverifiering',
    manage: 'Hantera',
    close: 'Stäng',
    on: 'På',
    off: 'Av',
    notChecked: 'Inte kontrollerat än',
    loadFailed: 'Kunde inte hämta status för tvåstegsverifiering.',
    actionFailed: 'Åtgärden kunde inte slutföras. Försök igen.',
    setupTotp: 'Ställ in authenticator-app',
    confirm: 'Bekräfta koden',
    code: '6-siffrig kod',
    codeRequired: 'Ange koden.',
    invalidCode: 'Koden är fel. Kontrollera enhetens klocka.',
    totpEnabled: 'Authenticator-appen är aktiverad.',
    addPasskey: 'Lägg till passkey',
    passkeyAdded: 'Passkey registrerad.',
    recoveryLeft: (count) => `${count} återställningskoder kvar.`,
    secret: 'Manuell nyckel (om QR-koden inte kan läsas)',
    recoveryCodes: 'Återställningskoder; visas bara en gång',
    saveCodes: 'Spara koderna på ett säkert ställe.',
    disableTitle: 'Stäng av tvåstegsverifiering',
    password: 'Lösenord',
    passwordRequired: 'Ange lösenordet.',
    disable: 'Stäng av',
    disabled: 'Tvåstegsverifiering är avstängd.',
  },
  en: {
    title: 'Two-factor authentication',
    manage: 'Manage',
    close: 'Close',
    on: 'On',
    off: 'Off',
    notChecked: 'Not checked yet',
    loadFailed: 'Could not load the two-factor status.',
    actionFailed: 'That action could not be completed. Try again.',
    setupTotp: 'Set up an authenticator app',
    confirm: 'Confirm code',
    code: '6-digit code',
    codeRequired: 'Enter the code.',
    invalidCode: 'That code is wrong. Check the device clock.',
    totpEnabled: 'The authenticator app is enabled.',
    addPasskey: 'Add a passkey',
    passkeyAdded: 'Passkey registered.',
    recoveryLeft: (count) => `${count} recovery codes left.`,
    secret: 'Manual key (if you cannot scan the QR code)',
    recoveryCodes: 'Recovery codes; shown only once',
    saveCodes: 'Save these codes somewhere safe.',
    disableTitle: 'Turn off two-factor authentication',
    password: 'Password',
    passwordRequired: 'Enter your password.',
    disable: 'Turn off',
    disabled: 'Two-factor authentication is off.',
  },
};

export function MfaSettings({ lang }: { lang: Language }) {
  const copy = COPY[lang];
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const openSection = async () => {
    setOpen(true);
    setError(null);
    setNotice(null);
    setBusy(true);
    const next = await api.getMfaStatus();
    setBusy(false);
    if (next) setStatus(next);
    else setError(copy.loadFailed);
  };

  const startTotp = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const next = await api.startTotpEnrollment();
    setBusy(false);
    if (next) setEnrollment(next);
    else setError(copy.actionFailed);
  };

  const confirmTotp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) {
      setError(copy.codeRequired);
      return;
    }
    setBusy(true);
    setError(null);
    const next = await api.confirmTotp(code.trim());
    setBusy(false);
    if (!next) {
      setError(copy.invalidCode);
      return;
    }
    setStatus(next);
    setEnrollment(null);
    setCode('');
    setNotice(copy.totpEnabled);
  };

  const addPasskey = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const options = await api.passkeyRegistrationOptions();
    if (!options) {
      setBusy(false);
      setError(copy.actionFailed);
      return;
    }
    try {
      const response = await startRegistration({ optionsJSON: options.options as never });
      const next = await api.registerPasskey(options.challengeId, response, 'Passkey');
      setBusy(false);
      if (!next) {
        setError(copy.actionFailed);
        return;
      }
      setStatus(next);
      setNotice(copy.passkeyAdded);
    } catch {
      setBusy(false);
      setError(copy.actionFailed);
    }
  };

  const disable = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError(copy.passwordRequired);
      return;
    }
    setBusy(true);
    setError(null);
    // An enabled factor always includes a confirmed authenticator, so a live
    // code is always part of turning it off.
    const ok = await api.disableMfa(password, code.trim());
    setBusy(false);
    if (!ok) {
      setError(copy.actionFailed);
      return;
    }
    setStatus({
      enabled: false,
      totp: { confirmed: false, recoveryCodesRemaining: 0 },
      passkeys: [],
    });
    setEnrollment(null);
    setPassword('');
    setCode('');
    setNotice(copy.disabled);
  };

  return (
    <div className="border-t border-line pt-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="block font-bold text-ink">{copy.title}</span>
          <span className="text-[11px] text-ink/65">
            {status ? (status.enabled ? copy.on : copy.off) : copy.notChecked}
          </span>
        </div>
        <button
          type="button"
          onClick={open ? () => setOpen(false) : openSection}
          disabled={busy}
          className="btn-ghost min-h-11 shrink-0 px-3 py-2 text-xs disabled:opacity-50"
        >
          {open ? copy.close : copy.manage}
        </button>
      </div>

      {open && (
        <div className="mt-3 space-y-3 rounded-xl border border-line bg-raised p-3 text-[11px]">
          {error && (
            <p role="alert" className="rounded-lg border border-berry/20 bg-berry/10 p-2 text-berry">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-forest">
              {notice}
            </p>
          )}

          {status && (
            <>
              {status.totp.confirmed && (
                <p className="font-semibold text-ink">
                  {copy.recoveryLeft(status.totp.recoveryCodesRemaining)}
                </p>
              )}
              {status.passkeys.length > 0 && (
                <ul className="space-y-1">
                  {status.passkeys.map((passkey) => (
                    <li key={passkey.id} className="flex items-center gap-1.5 text-ink/75">
                      <KeyRound className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                      {passkey.name}
                    </li>
                  ))}
                </ul>
              )}

              {!status.enabled && !enrollment && (
                <button
                  type="button"
                  onClick={startTotp}
                  disabled={busy}
                  className="btn-primary min-h-11 w-full py-2 text-xs disabled:opacity-50"
                >
                  {copy.setupTotp}
                </button>
              )}

              {status.totp.confirmed && (
                <button
                  type="button"
                  onClick={addPasskey}
                  disabled={busy}
                  className="btn-ghost min-h-11 w-full justify-center py-2 text-xs disabled:opacity-50"
                >
                  {busy ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  )}
                  {copy.addPasskey}
                </button>
              )}

              {enrollment && (
                <div className="space-y-2 rounded-lg border border-line bg-surface p-2">
                  <p className="font-bold text-ink">{copy.secret}</p>
                  <code className="block break-all font-mono text-[10px] text-ink/80" dir="ltr">
                    {enrollment.uri}
                  </code>
                  <code className="block break-all font-mono text-[10px] text-ink/80" dir="ltr">
                    {enrollment.secret}
                  </code>
                  <p className="font-bold text-ink">{copy.recoveryCodes}</p>
                  <div className="grid grid-cols-2 gap-1 font-mono text-[10px] text-ink/80" dir="ltr">
                    {enrollment.recoveryCodes.map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </div>
                  <p className="text-ink/65">{copy.saveCodes}</p>
                  <form onSubmit={confirmTotp} className="space-y-2">
                    <label htmlFor="mfa-confirm-code" className="block font-semibold text-ink/75">
                      {copy.code}
                    </label>
                    <input
                      id="mfa-confirm-code"
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      inputMode="numeric"
                      className="w-full rounded-lg border border-line bg-raised px-2 py-1.5 font-mono text-xs text-ink outline-none focus:border-brand"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="btn-primary min-h-11 w-full py-2 text-xs disabled:opacity-50"
                    >
                      {copy.confirm}
                    </button>
                  </form>
                </div>
              )}

              {status.enabled && (
                <form onSubmit={disable} className="space-y-2 border-t border-line pt-3">
                  <p className="font-bold text-ink">{copy.disableTitle}</p>
                  <label htmlFor="mfa-disable-password" className="block font-semibold text-ink/75">
                    {copy.password}
                  </label>
                  <input
                    id="mfa-disable-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full rounded-lg border border-line bg-raised px-2 py-1.5 text-xs text-ink outline-none focus:border-brand"
                  />
                  {/* Enabled implies a confirmed authenticator, so a code is
                      always required to turn the factor off. */}
                  <label htmlFor="mfa-disable-code" className="block font-semibold text-ink/75">
                    {copy.code}
                  </label>
                  <input
                    id="mfa-disable-code"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    inputMode="numeric"
                    className="w-full rounded-lg border border-line bg-raised px-2 py-1.5 font-mono text-xs text-ink outline-none focus:border-brand"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-11 w-full rounded-[10px] border border-berry/25 bg-berry/10 py-2 text-xs font-bold text-berry disabled:opacity-50"
                  >
                    {copy.disable}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
