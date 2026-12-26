'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from '@/components/icons';
import { Modal } from '@/components/ui/Modal';
import { ProfileAccountCopy } from './profileCopy';

interface DeleteAccountModalProps {
  open: boolean;
  accountCopy: ProfileAccountCopy;
  hasPassword?: boolean;
  password: string;
  error: string | null;
  deleting: boolean;
  onPasswordChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  open,
  accountCopy,
  hasPassword = true,
  password,
  error,
  deleting,
  onPasswordChange,
  onClose,
  onSubmit,
}) => {
  const canConfirm = hasPassword
    ? Boolean(password)
    : password.trim().toUpperCase() === 'DELETE';

  return (
    <Modal
      open={open}
      onClose={onClose}
      label={accountCopy.deleteConfirmTitle}
      overlayClassName="animate-fade-in"
      panelClassName="max-w-sm p-5"
    >
      <div className="mb-3 flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-berry/10 text-berry">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-ink">{accountCopy.deleteConfirmTitle}</h3>
          <p className="mt-1 text-[11px] leading-5 text-ink/70">
            {hasPassword ? accountCopy.deleteConfirmBody : accountCopy.deleteConfirmOAuthBody}
          </p>
        </div>
      </div>
      <form onSubmit={onSubmit} className="space-y-3">
        {error && (
          <p role="alert" className="rounded-lg border border-berry/20 bg-berry/10 p-2 text-[11px] text-berry">
            {error}
          </p>
        )}
        <div>
          <label htmlFor="delete-password" className="mb-1 block text-[11px] font-semibold text-ink/75">
            {hasPassword ? accountCopy.password : accountCopy.deleteConfirmPhraseLabel}
          </label>
          <input
            id="delete-password"
            type={hasPassword ? 'password' : 'text'}
            autoComplete={hasPassword ? 'current-password' : 'off'}
            placeholder={hasPassword ? undefined : 'DELETE'}
            dir={hasPassword ? undefined : 'ltr'}
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            required
            className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-xs text-ink outline-none focus:border-berry"
          />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn-ghost min-h-11 flex-1 py-2 text-xs">
            {accountCopy.cancel}
          </button>
          <button
            type="submit"
            disabled={deleting || !canConfirm}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-berry px-3 py-2 text-xs font-bold text-white transition hover:bg-berry/90 disabled:opacity-50"
          >
            {deleting && <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {accountCopy.confirm}
          </button>
        </div>
      </form>
    </Modal>
  );
};
