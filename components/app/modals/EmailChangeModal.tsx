'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle, Mail, RefreshCw } from 'lucide-react';
import { isValidEmail } from '@/lib/email';
import { DICTIONARY, type Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import type { EmailChangeFailureCode } from '@/lib/api-client/auth';
import { Modal } from '@/components/ui/Modal';

interface EmailChangeModalProps {
  open: boolean;
  currentEmail: string;
  lang: Language;
  onClose: () => void;
}

type LocalError = 'invalidEmail' | 'sameEmail' | 'passwordRequired';
type FormError = LocalError | Exclude<EmailChangeFailureCode, 'invalid_email'>;

/**
 * The account email is changed in two steps: both inboxes must confirm the
 * request, and the API never says whether another account owns the new address.
 * This form owns its fields and its request generation, so closing and
 * reopening it cannot show a stale result.
 */
export function EmailChangeModal({
  open,
  currentEmail,
  lang,
  onClose,
}: EmailChangeModalProps) {
  const copy = DICTIONARY[lang].emailChange;
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const requestRef = useRef(0);

  // A fresh open never shows the previous address, error, or pending result.
  useEffect(() => {
    if (!open) return;
    requestRef.current += 1;
    setNewEmail('');
    setCurrentPassword('');
    setSending(false);
    setPending(false);
    setError(null);
  }, [open]);

  const errorMessages: Record<FormError, string> = {
    invalidEmail: copy.invalidEmail,
    sameEmail: copy.sameEmail,
    passwordRequired: copy.passwordRequired,
    wrong_password: copy.wrongPassword,
    rate_limited: copy.rateLimited,
    unavailable: copy.unavailable,
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!isValidEmail(email)) {
      setError('invalidEmail');
      return;
    }
    if (email === currentEmail.trim().toLowerCase()) {
      setError('sameEmail');
      return;
    }
    if (!currentPassword) {
      setError('passwordRequired');
      return;
    }

    setError(null);
    setSending(true);
    const requestId = ++requestRef.current;
    const result = await api.requestEmailChange(email, currentPassword, lang);
    // The modal was closed and reopened while the request was in flight.
    if (requestId !== requestRef.current) return;
    setSending(false);
    if (result.success) {
      setPending(true);
      return;
    }
    setError(result.code === 'invalid_email' ? 'invalidEmail' : result.code);
  };

  const emailInvalid = error === 'invalidEmail' || error === 'sameEmail';
  const passwordInvalid = error === 'passwordRequired' || error === 'wrong_password';

  return (
    <Modal
      open={open}
      onClose={onClose}
      label={copy.title}
      overlayClassName="animate-fade-in"
      panelClassName="max-w-md p-5"
    >
      <div className="mb-4 flex items-start gap-3 border-b border-line pb-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-wash text-brand">
          <Mail className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-ink">{copy.title}</h3>
          <p className="mt-1 text-[11px] leading-5 text-ink/65">{copy.description}</p>
        </div>
      </div>

      {pending ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-xl border border-forest/25 bg-forest/10 p-4 text-xs leading-6 text-ink/80"
          >
            <CheckCircle className="mb-2 h-6 w-6 text-forest" aria-hidden="true" />
            <h4 className="font-bold text-ink">{copy.pendingTitle}</h4>
            <p className="mt-1">{copy.pendingBody}</p>
          </div>
          <button type="button" onClick={onClose} className="btn-primary min-h-11 w-full py-2.5 text-xs">
            {copy.done}
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="rounded-xl border border-line bg-raised p-3">
            <span className="block text-[10px] font-semibold uppercase tracking-stamp text-ink/65">
              {copy.currentLabel}
            </span>
            <span className="mt-1 block break-all font-mono font-bold text-ink" dir="ltr">
              {currentEmail}
            </span>
          </div>

          {error && (
            <p
              id="email-change-error"
              role="alert"
              className="rounded-lg border border-berry/20 bg-berry/10 p-2 text-[11px] text-berry"
            >
              {errorMessages[error]}
            </p>
          )}

          <div>
            <label
              htmlFor="email-change-new"
              className="mb-1 block text-[11px] font-semibold text-ink/75"
            >
              {copy.newLabel}
            </label>
            <input
              id="email-change-new"
              type="email"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              value={newEmail}
              onChange={(event) => {
                setNewEmail(event.target.value);
                setError(null);
              }}
              placeholder={copy.newPlaceholder}
              aria-invalid={emailInvalid}
              aria-describedby={error ? 'email-change-error' : undefined}
              className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-xs text-ink outline-none focus:border-brand"
            />
          </div>

          <div>
            <label
              htmlFor="email-change-password"
              className="mb-1 block text-[11px] font-semibold text-ink/75"
            >
              {copy.passwordLabel}
            </label>
            <input
              id="email-change-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                setError(null);
              }}
              aria-invalid={passwordInvalid}
              aria-describedby={error ? 'email-change-error' : 'email-change-password-hint'}
              className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-xs text-ink outline-none focus:border-brand"
            />
            <p id="email-change-password-hint" className="mt-1 text-[10px] leading-5 text-ink/65">
              {copy.passwordHint}
            </p>
          </div>

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost min-h-11 flex-1 py-2 text-xs">
              {copy.cancel}
            </button>
            <button
              type="submit"
              disabled={sending}
              aria-busy={sending}
              className="btn-primary flex min-h-11 flex-1 items-center justify-center gap-1.5 py-2 text-xs disabled:opacity-50"
            >
              {sending && <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {sending ? copy.sending : copy.submit}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
