'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck } from '@/components/icons';
import { Modal } from '@/components/ui/Modal';
import { localizedHref } from '@/lib/routes';
import type { Language } from '@/lib/i18n';

interface GuidelinesCopy {
  eyebrow: string;
  title: string;
  body: string;
  read: string;
  accept: string;
  submit: string;
  submitting: string;
  signOut: string;
  signingOut: string;
  required: string;
  failed: string;
  outdated: string;
  signOutFailed: string;
}

const COPY: Record<Language, GuidelinesCopy> = {
  fa: {
    eyebrow: 'به‌روزرسانی قواعد',
    title: 'قواعد جامعه به‌روز شده است',
    body: 'قواعد دیدار محترمانه را تازه کرده‌ایم. نسخهٔ تازه را بخوانید و برای ادامه آن را بپذیرید.',
    read: 'خواندن قواعد جامعه',
    accept: 'قواعد جامعهٔ به‌روزشده را خوانده‌ام و می‌پذیرم.',
    submit: 'پذیرش و ادامه',
    submitting: 'در حال ثبت…',
    signOut: 'به‌جای آن خارج شوم',
    signingOut: 'در حال خروج…',
    required: 'برای ادامه باید قواعد جامعه را بپذیرید.',
    failed: 'پذیرش ذخیره نشد. اتصال را بررسی کنید و دوباره تلاش کنید.',
    outdated: 'قواعد دوباره تغییر کرده‌اند. صفحه را تازه کنید و نسخهٔ تازه را بخوانید.',
    signOutFailed: 'خروج ناموفق بود. اتصال را بررسی کنید و دوباره تلاش کنید.',
  },
  sv: {
    eyebrow: 'Uppdaterade regler',
    title: 'Gemenskapsreglerna har ändrats',
    body: 'Vi har uppdaterat reglerna för ett respektfullt möte. Läs den nya versionen och godkänn den för att fortsätta.',
    read: 'Läs gemenskapsreglerna',
    accept: 'Jag har läst och godkänner de uppdaterade gemenskapsreglerna.',
    submit: 'Godkänn och fortsätt',
    submitting: 'Sparar…',
    signOut: 'Logga ut i stället',
    signingOut: 'Loggar ut…',
    required: 'Du måste godkänna gemenskapsreglerna för att fortsätta.',
    failed: 'Det gick inte att spara godkännandet. Kontrollera anslutningen och försök igen.',
    outdated:
      'Reglerna har ändrats igen. Ladda om sidan och läs den senaste versionen.',
    signOutFailed: 'Utloggningen misslyckades. Kontrollera anslutningen och försök igen.',
  },
  en: {
    eyebrow: 'Updated rules',
    title: 'Community guidelines have changed',
    body: 'We updated the rules for a respectful meetup. Read the new version and accept it to continue.',
    read: 'Read the community guidelines',
    accept: 'I have read and accept the updated community guidelines.',
    submit: 'Accept and continue',
    submitting: 'Saving…',
    signOut: 'Sign out instead',
    signingOut: 'Signing out…',
    required: 'You must accept the community guidelines to continue.',
    failed: 'Could not save your acceptance. Check your connection and try again.',
    outdated: 'The guidelines changed again. Reload the page and read the newest version.',
    signOutFailed: 'Sign out failed. Check your connection and try again.',
  },
};

const blockClose = () => undefined;

interface GuidelinesUpdateModalProps {
  lang: Language;
  version: string;
  /** Server-confirmed acceptance, or the reason it did not happen. */
  onAccept: (
    version: string
  ) => Promise<'success' | 'expired' | 'outdated' | 'failed'>;
  onSignOut: () => Promise<boolean>;
}

/**
 * Blocking consent surface for a signed-in member whose stored version is
 * older than the shipped guidelines. Acceptance is durable only after the API
 * returns the updated member; Escape and the backdrop never dismiss it, and a
 * failed request keeps the checked box so the retry is one click away.
 */
export const GuidelinesUpdateModal: React.FC<GuidelinesUpdateModalProps> = ({
  lang,
  version,
  onAccept,
  onSignOut,
}) => {
  const copy = COPY[lang];
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<
    'required' | 'failed' | 'outdated' | 'signOutFailed' | null
  >(null);
  const [busy, setBusy] = useState<'accept' | 'signout' | null>(null);
  const checkboxRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (error === 'required') {
      checkboxRef.current?.focus();
    } else if (error) {
      alertRef.current?.focus();
    }
  }, [error]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    if (!accepted) {
      setError('required');
      return;
    }
    busyRef.current = true;
    setBusy('accept');
    setError(null);
    try {
      const result = await onAccept(version);
      if (result === 'failed') setError('failed');
      else if (result === 'outdated') setError('outdated');
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const signOut = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy('signout');
    setError(null);
    try {
      // The dialog owns the failure copy; a toast behind this overlay would be
      // invisible and would announce a second outcome.
      const signedOut = await onSignOut();
      if (!signedOut) setError('signOutFailed');
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  return (
    <Modal
      open
      onClose={blockClose}
      labelledBy="guidelines-update-title"
      describedBy="guidelines-update-description"
      overlayClassName="z-[80]"
      closeOnBackdrop={false}
      panelClassName="max-w-lg"
    >
      <form
        aria-label={copy.title}
        aria-busy={busy === 'accept'}
        noValidate
        onSubmit={submit}
        className="p-5 sm:p-6"
      >
        <p className="eyebrow flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {copy.eyebrow}
        </p>
        <h2 id="guidelines-update-title" className="display mt-2 text-2xl text-ink">
          {copy.title}
        </h2>
        <p
          id="guidelines-update-description"
          className="mt-3 text-sm leading-6 text-ink/75"
        >
          {copy.body}
        </p>

        <p className="mt-4">
          <Link
            href={localizedHref(lang, '/guidelines')}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-bold text-brand underline underline-offset-2 hover:text-ink"
          >
            {copy.read}
          </Link>{' '}
          <span className="text-xs text-ink/60">({version})</span>
        </p>

        <label
          htmlFor="guidelines-update-accept"
          className="mt-5 flex items-start gap-3 rounded-xl border border-line bg-raised p-3 text-xs leading-5 text-ink/80"
        >
          <input
            ref={checkboxRef}
            id="guidelines-update-accept"
            type="checkbox"
            checked={accepted}
            onChange={(event) => {
              setAccepted(event.target.checked);
              if (event.target.checked && error === 'required') setError(null);
            }}
            required
            aria-required="true"
            aria-invalid={error === 'required' ? true : undefined}
            aria-describedby={
              error === 'required' ? 'guidelines-update-error' : undefined
            }
            className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
          />
          <span>{copy.accept}</span>
        </label>

        {error && (
          <p
            id="guidelines-update-error"
            ref={alertRef}
            role="alert"
            tabIndex={-1}
            className="mt-3 rounded-xl border border-berry/20 bg-berry/10 p-3 text-xs leading-5 text-berry outline-none focus:ring-2 focus:ring-berry/40"
          >
            {copy[error]}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
          <button
            type="submit"
            disabled={busy !== null}
            className="min-h-11 w-full rounded-xl btn-primary px-4 py-2.5 text-xs font-bold text-ink shadow-md shadow-ink/10 transition disabled:opacity-50 sm:w-auto"
          >
            {busy === 'accept' ? copy.submitting : copy.submit}
          </button>
          <button
            type="button"
            onClick={signOut}
            disabled={busy !== null}
            className="min-h-11 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-bold text-ink transition hover:border-ink/30 disabled:opacity-50 sm:w-auto"
          >
            {busy === 'signout' ? copy.signingOut : copy.signOut}
          </button>
        </div>
      </form>
    </Modal>
  );
};
