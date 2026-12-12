'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle, KeyRound, RefreshCw } from 'lucide-react';
import { DICTIONARY, type Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';

interface ChangePasswordModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

type Field = 'current' | 'new' | 'confirm';
type FormError =
  | 'currentRequired'
  | 'newRequired'
  | 'tooShort'
  | 'samePassword'
  | 'confirmRequired'
  | 'mismatch'
  | 'wrong_password'
  | 'invalid_password'
  | 'rate_limited'
  | 'unavailable';

const ERROR_FIELD: Partial<Record<FormError, Field>> = {
  currentRequired: 'current',
  wrong_password: 'current',
  newRequired: 'new',
  tooShort: 'new',
  samePassword: 'new',
  invalid_password: 'new',
  confirmRequired: 'confirm',
  mismatch: 'confirm',
};

/**
 * The password form owns its request generation: closing and reopening the
 * dialog cannot show a late result from the previous attempt. A successful
 * change keeps this browser signed in; the API revokes every other session.
 */
export function ChangePasswordModal({ open, lang, onClose }: ChangePasswordModalProps) {
  const copy = DICTIONARY[lang].changePassword;
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const requestRef = useRef(0);
  const currentRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const fieldRefs: Record<Field, React.RefObject<HTMLInputElement>> = {
    current: currentRef,
    new: newRef,
    confirm: confirmRef,
  };

  useEffect(() => {
    requestRef.current += 1;
    if (!open) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSending(false);
    setSuccess(false);
    setError(null);
  }, [open]);

  useEffect(() => {
    if (success) doneRef.current?.focus();
  }, [success]);

  const errorMessages: Record<FormError, string> = {
    currentRequired: copy.currentRequired,
    newRequired: copy.newRequired,
    tooShort: copy.tooShort,
    samePassword: copy.samePassword,
    confirmRequired: copy.confirmRequired,
    mismatch: copy.mismatch,
    wrong_password: copy.wrongPassword,
    invalid_password: copy.invalidPassword,
    rate_limited: copy.rateLimited,
    unavailable: copy.unavailable,
  };

  const showError = (next: FormError) => {
    setError(next);
    const field = ERROR_FIELD[next];
    if (field) fieldRefs[field].current?.focus();
  };

  const clearError = () => {
    if (error) setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentPassword) {
      showError('currentRequired');
      return;
    }
    if (!newPassword) {
      showError('newRequired');
      return;
    }
    if (newPassword.length < 8) {
      showError('tooShort');
      return;
    }
    if (newPassword === currentPassword) {
      showError('samePassword');
      return;
    }
    if (!confirmPassword) {
      showError('confirmRequired');
      return;
    }
    if (confirmPassword !== newPassword) {
      showError('mismatch');
      return;
    }

    setError(null);
    setSending(true);
    const requestId = ++requestRef.current;
    const result = await api.changePassword(currentPassword, newPassword);
    if (requestId !== requestRef.current) return;
    setSending(false);
    if (result.success) {
      setSuccess(true);
      return;
    }
    showError(result.code);
  };

  const errorField = error ? ERROR_FIELD[error] : undefined;
  const invalid = (field: Field) => (errorField === field ? true : undefined);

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
          <KeyRound className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-ink">{copy.title}</h3>
          <p className="mt-1 text-[11px] leading-5 text-ink/65">{copy.description}</p>
        </div>
      </div>

      {success ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-xl border border-forest/25 bg-forest/10 p-4 text-xs leading-6 text-ink/80"
          >
            <CheckCircle className="mb-2 h-6 w-6 text-forest" aria-hidden="true" />
            <h4 className="font-bold text-ink">{copy.successTitle}</h4>
            <p className="mt-1">{copy.successBody}</p>
          </div>
          <button
            ref={doneRef}
            type="button"
            onClick={onClose}
            className="btn-primary min-h-11 w-full py-2.5 text-xs"
          >
            {copy.done}
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p
              id="change-password-error"
              role="alert"
              className="rounded-lg border border-berry/20 bg-berry/10 p-2 text-[11px] text-berry"
            >
              {errorMessages[error]}
            </p>
          )}

          <div>
            <label
              htmlFor="change-password-current"
              className="mb-1 block text-[11px] font-semibold text-ink/75"
            >
              {copy.currentLabel}
            </label>
            <input
              ref={currentRef}
              id="change-password-current"
              type="password"
              autoComplete="current-password"
              maxLength={200}
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                clearError();
              }}
              required
              aria-invalid={invalid('current')}
              aria-describedby={
                errorField === 'current' ? 'change-password-error' : undefined
              }
              className="min-h-11 w-full rounded-xl border border-line bg-raised px-3 py-2.5 text-base text-ink outline-none focus:border-brand sm:text-xs"
            />
          </div>

          <div>
            <label
              htmlFor="change-password-new"
              className="mb-1 block text-[11px] font-semibold text-ink/75"
            >
              {copy.newLabel}
            </label>
            <input
              ref={newRef}
              id="change-password-new"
              type="password"
              autoComplete="new-password"
              maxLength={200}
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                clearError();
              }}
              required
              aria-invalid={invalid('new')}
              aria-describedby={
                errorField === 'new'
                  ? 'change-password-error'
                  : 'change-password-hint'
              }
              className="min-h-11 w-full rounded-xl border border-line bg-raised px-3 py-2.5 text-base text-ink outline-none focus:border-brand sm:text-xs"
            />
            <p id="change-password-hint" className="mt-1 text-[10px] leading-5 text-ink/65">
              {copy.passwordHint}
            </p>
          </div>

          <div>
            <label
              htmlFor="change-password-confirm"
              className="mb-1 block text-[11px] font-semibold text-ink/75"
            >
              {copy.confirmLabel}
            </label>
            <input
              ref={confirmRef}
              id="change-password-confirm"
              type="password"
              autoComplete="new-password"
              maxLength={200}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                clearError();
              }}
              required
              aria-invalid={invalid('confirm')}
              aria-describedby={
                errorField === 'confirm' ? 'change-password-error' : undefined
              }
              className="min-h-11 w-full rounded-xl border border-line bg-raised px-3 py-2.5 text-base text-ink outline-none focus:border-brand sm:text-xs"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost min-h-11 flex-1 py-2 text-xs"
            >
              {copy.cancel}
            </button>
            <button
              type="submit"
              disabled={sending}
              aria-busy={sending}
              className="btn-primary flex min-h-11 flex-1 items-center justify-center gap-1.5 py-2 text-xs disabled:opacity-50"
            >
              {sending && <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {sending ? copy.submitting : copy.submit}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
