'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, LogOut, MonitorSmartphone, RefreshCw } from '@/components/icons';
import { api } from '@/lib/api';
import type { Language } from '@/lib/i18n';
import type { ActiveSession } from '@/lib/types';
import { Modal } from '@/components/ui/Modal';

interface SessionCopy {
  active: string;
  description: string;
  manage: string;
  hide: string;
  loading: string;
  failed: string;
  retry: string;
  thisDevice: string;
  lastUsed: string;
  revoke: string;
  thisDeviceAction: string;
  revoking: string;
  revokeOthers: string;
  revokingOthers: string;
  revoked: string;
  revokedOthers: string;
  noOthers: string;
  unknownDevice: string;
  signOutAll: string;
  signOutAllTitle: string;
  signOutAllBody: string;
  signOutAllConfirm: string;
  signingOutAll: string;
  signOutAllFailed: string;
  cancel: string;
}

const COPY: Record<Language, SessionCopy> = {
  fa: {
    active: 'نشست‌های فعال',
    description: 'دستگاه‌هایی که به حساب تو وارد شده‌اند.',
    manage: 'مدیریت نشست‌ها',
    hide: 'بستن فهرست',
    loading: 'در حال خواندن نشست‌ها…',
    failed: 'خواندن نشست‌ها ناموفق بود. دوباره تلاش کن.',
    retry: 'تلاش دوباره',
    thisDevice: 'همین دستگاه',
    lastUsed: 'آخرین فعالیت',
    revoke: 'خروج',
    thisDeviceAction: 'خروج از همین دستگاه',
    revoking: 'در حال خروج…',
    revokeOthers: 'خروج از همهٔ دستگاه‌های دیگر',
    revokingOthers: 'در حال خروج…',
    revoked: 'آن نشست بسته شد.',
    revokedOthers: 'همهٔ نشست‌های دیگر بسته شدند.',
    noOthers: 'دستگاه دیگری وارد نشده است.',
    unknownDevice: 'دستگاه ناشناس',
    signOutAll: 'خروج از همهٔ دستگاه‌ها',
    signOutAllTitle: 'از همهٔ دستگاه‌ها خارج شوی؟',
    signOutAllBody:
      'همین دستگاه و همهٔ دستگاه‌های دیگر از حساب خارج می‌شوند. برای ادامه باید دوباره وارد شوی.',
    signOutAllConfirm: 'خروج از همه',
    signingOutAll: 'در حال خروج…',
    signOutAllFailed:
      'خروج از همهٔ دستگاه‌ها انجام نشد. اتصال را بررسی کن و دوباره تلاش کن.',
    cancel: 'انصراف',
  },
  sv: {
    active: 'Aktiva sessioner',
    description: 'Enheter som är inloggade på ditt konto.',
    manage: 'Hantera sessioner',
    hide: 'Dölj sessioner',
    loading: 'Läser sessioner…',
    failed: 'Det gick inte att läsa sessionerna. Försök igen.',
    retry: 'Försök igen',
    thisDevice: 'Den här enheten',
    lastUsed: 'Senast aktiv',
    revoke: 'Logga ut',
    thisDeviceAction: 'Logga ut den här enheten',
    revoking: 'Loggar ut…',
    revokeOthers: 'Logga ut alla andra enheter',
    revokingOthers: 'Loggar ut…',
    revoked: 'Sessionen loggades ut.',
    revokedOthers: 'Alla andra sessioner loggades ut.',
    noOthers: 'Ingen annan enhet är inloggad.',
    unknownDevice: 'Okänd enhet',
    signOutAll: 'Logga ut från alla enheter',
    signOutAllTitle: 'Logga ut från alla enheter?',
    signOutAllBody:
      'Den här enheten och alla andra enheter loggas ut. Du måste logga in igen för att fortsätta.',
    signOutAllConfirm: 'Logga ut överallt',
    signingOutAll: 'Loggar ut…',
    signOutAllFailed:
      'Det gick inte att logga ut från alla enheter. Kontrollera anslutningen och försök igen.',
    cancel: 'Avbryt',
  },
  en: {
    active: 'Active sessions',
    description: 'Devices signed in to your account.',
    manage: 'Manage sessions',
    hide: 'Hide sessions',
    loading: 'Loading sessions…',
    failed: 'Could not load active sessions. Try again.',
    retry: 'Try again',
    thisDevice: 'This device',
    lastUsed: 'Last active',
    revoke: 'Sign out',
    thisDeviceAction: 'Sign out this device',
    revoking: 'Signing out…',
    revokeOthers: 'Sign out all other devices',
    revokingOthers: 'Signing out others…',
    revoked: 'That session was signed out.',
    revokedOthers: 'All other sessions were signed out.',
    noOthers: 'No other device is signed in.',
    unknownDevice: 'Unknown device',
    signOutAll: 'Sign out all devices',
    signOutAllTitle: 'Sign out all devices?',
    signOutAllBody:
      'This device and every other device will be signed out. You must sign in again to continue.',
    signOutAllConfirm: 'Sign out everywhere',
    signingOutAll: 'Signing out…',
    signOutAllFailed:
      'Could not sign out all devices. Check your connection and try again.',
    cancel: 'Cancel',
  },
};

const LOCALES: Record<Language, string> = {
  fa: 'fa-SE',
  sv: 'sv-SE',
  en: 'en-SE',
};

const DEVICE_HINTS = ['iPhone', 'iPad', 'Android', 'Windows', 'Macintosh', 'Linux'];

function deviceLabel(userAgent: string | null, unknown: string): string {
  if (!userAgent) return unknown;
  return DEVICE_HINTS.find((hint) => userAgent.includes(hint)) ?? unknown;
}

function lastUsedLabel(value: string, lang: Language): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(LOCALES[lang], {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

interface SessionManagerProps {
  lang: Language;
  /** Revoke every session, including this one, after server confirmation. */
  onLogoutAll: () => Promise<'success' | 'expired' | 'failed'>;
  /** Reset this tab after the API revoked its current session. */
  onSessionEnded: () => void;
}

/**
 * Lean session list for the settings dialog. It loads only when opened, keeps
 * every action behind the authenticated API, and lets the transport broadcast
 * the sign-out to sibling tabs when the current session is revoked.
 */
export const SessionManager: React.FC<SessionManagerProps> = ({
  lang,
  onLogoutAll,
  onSessionEnded,
}) => {
  const copy = COPY[lang];
  const [expanded, setExpanded] = useState(false);
  const [sessions, setSessions] = useState<ActiveSession[] | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sendingAll, setSendingAll] = useState(false);
  const [allError, setAllError] = useState(false);
  const loadRef = useRef(0);
  const allAlertRef = useRef<HTMLParagraphElement>(null);

  const loadSessions = useCallback(async () => {
    // A slow response from an older open cannot replace the newer list.
    const requestId = ++loadRef.current;
    setBusy('load');
    setError(false);
    const rows = await api.getSessions();
    if (requestId !== loadRef.current) return;
    setBusy(null);
    if (rows === null) {
      setError(true);
      return;
    }
    setSessions(rows);
  }, []);

  useEffect(() => {
    if (expanded) void loadSessions();
    return () => {
      loadRef.current += 1;
    };
  }, [expanded, loadSessions]);

  useEffect(() => {
    if (allError) allAlertRef.current?.focus();
  }, [allError]);

  const open = () => {
    setError(false);
    setNotice(null);
    setExpanded(true);
  };

  const hide = () => {
    // Invalidate an outstanding list request; a reopen starts a new one.
    loadRef.current += 1;
    setBusy(null);
    setExpanded(false);
  };

  const openSignOutAll = () => {
    setAllError(false);
    setConfirmOpen(true);
  };

  const closeSignOutAll = () => {
    if (sendingAll) return;
    setAllError(false);
    setConfirmOpen(false);
  };

  const confirmSignOutAll = async () => {
    if (sendingAll) return;
    setSendingAll(true);
    setAllError(false);
    const result = await onLogoutAll();
    if (result === 'failed') {
      setSendingAll(false);
      setAllError(true);
      return;
    }
    // The provider already reset the session and unmounted this surface. Keep
    // the dialog closed for a parent that keeps it mounted in a test harness.
    setSendingAll(false);
    setConfirmOpen(false);
  };

  const revoke = async (session: ActiveSession) => {
    setBusy(session.id);
    setError(false);
    setNotice(null);
    const result = await api.revokeSession(session.id);
    setBusy(null);
    if (!result.success) {
      setError(true);
      return;
    }
    if (result.current) {
      onSessionEnded();
      return;
    }
    setNotice(copy.revoked);
    await loadSessions();
  };

  const revokeOthers = async () => {
    setBusy('others');
    setError(false);
    setNotice(null);
    const result = await api.revokeOtherSessions();
    setBusy(null);
    if (!result.success) {
      setError(true);
      return;
    }
    setNotice(copy.revokedOthers);
    await loadSessions();
  };

  const others = sessions?.filter((session) => !session.current) ?? [];
  const disabled = busy !== null;

  if (!expanded) {
    return (
      <div
        id="active-sessions"
        className="flex items-center justify-between gap-3 border-t border-line pt-3"
      >
        <div className="flex items-center gap-2.5">
          <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
          <div>
            <span className="block font-bold text-ink">{copy.active}</span>
            <span className="text-[11px] text-ink/65">{copy.description}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={open}
          aria-expanded={false}
          className="btn-ghost min-h-11 shrink-0 px-3 py-2 text-xs"
        >
          {copy.manage}
        </button>
      </div>
    );
  }

  return (
    <>
    <div id="active-sessions" className="space-y-3 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
          <span className="font-bold text-ink">{copy.active}</span>
        </div>
        <button
          type="button"
          onClick={hide}
          aria-expanded
          aria-controls="active-sessions"
          autoFocus
          className="inline-flex min-h-11 items-center text-[11px] font-bold text-ink/60 hover:text-ink"
        >
          {copy.hide}
        </button>
      </div>

      {sessions === null && !error && (
        <p role="status" className="flex items-center gap-1.5 text-[11px] text-ink/65">
          <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
          {copy.loading}
        </p>
      )}

      {error && (
        <div className="rounded-lg border border-berry/20 bg-berry/10 p-2">
          <p role="alert" className="text-[11px] text-berry">
            {copy.failed}
          </p>
          <button
            type="button"
            onClick={() => void loadSessions()}
            disabled={disabled}
            className="mt-1 inline-flex min-h-11 items-center text-[11px] font-bold text-berry underline disabled:opacity-50"
          >
            {copy.retry}
          </button>
        </div>
      )}

      {notice && (
        <p role="status" className="text-[11px] text-forest">
          {notice}
        </p>
      )}

      {sessions !== null && (
        <>
          <ul aria-label={copy.active} className="space-y-1.5">
            {sessions.map((session) => {
              const device = deviceLabel(session.userAgent, copy.unknownDevice);
              const action = session.current ? copy.thisDeviceAction : copy.revoke;
              return (
                <li
                  key={session.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line bg-raised p-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[11px] font-bold text-ink">{device}</span>
                      {session.current && (
                        <span className="shrink-0 rounded-[4px] bg-brand-wash px-1.5 py-0.5 text-[9px] font-bold text-brand">
                          {copy.thisDevice}
                        </span>
                      )}
                    </div>
                    <span className="block text-[10px] text-ink/60">
                      {copy.lastUsed}: {lastUsedLabel(session.lastUsedAt, lang)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void revoke(session)}
                    disabled={disabled}
                    aria-label={`${action}: ${device}`}
                    className="inline-flex min-h-11 shrink-0 items-center text-[10px] font-bold text-berry hover:underline disabled:opacity-50"
                  >
                    {busy === session.id ? copy.revoking : action}
                  </button>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            onClick={() => void revokeOthers()}
            disabled={disabled || others.length === 0}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[8px] border border-berry/20 bg-berry/[0.06] py-2 text-[11px] font-bold text-berry transition hover:bg-berry/10 disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {busy === 'others' ? copy.revokingOthers : copy.revokeOthers}
          </button>

          {others.length === 0 && (
            <p className="text-[10px] text-ink/60">{copy.noOthers}</p>
          )}

          <div className="border-t border-line pt-3">
            <button
              type="button"
              onClick={openSignOutAll}
              disabled={disabled}
              aria-haspopup="dialog"
              aria-expanded={confirmOpen}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[8px] border border-berry/40 py-2 text-[11px] font-bold text-berry transition hover:bg-berry/10 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.signOutAll}
            </button>
          </div>
        </>
      )}
    </div>

    <Modal
      open={confirmOpen}
      onClose={closeSignOutAll}
      labelledBy="sign-out-all-title"
      describedBy="sign-out-all-description"
      closeOnBackdrop={!sendingAll}
      panelClassName="max-w-md p-5"
    >
      <div className="mb-4 flex items-start gap-3 border-b border-line pb-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-berry/10 text-berry">
          <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <h3 id="sign-out-all-title" className="text-sm font-bold text-ink">
            {copy.signOutAllTitle}
          </h3>
          <p
            id="sign-out-all-description"
            className="mt-1 text-[11px] leading-5 text-ink/65"
          >
            {copy.signOutAllBody}
          </p>
        </div>
      </div>

      {allError && (
        <p
          ref={allAlertRef}
          id="sign-out-all-error"
          role="alert"
          tabIndex={-1}
          className="mb-3 rounded-lg border border-berry/20 bg-berry/10 p-2 text-[11px] text-berry outline-none"
        >
          {copy.signOutAllFailed}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={closeSignOutAll}
          disabled={sendingAll}
          className="btn-ghost min-h-11 flex-1 py-2 text-xs disabled:opacity-50"
        >
          {copy.cancel}
        </button>
        <button
          type="button"
          onClick={() => void confirmSignOutAll()}
          aria-busy={sendingAll}
          aria-disabled={sendingAll}
          aria-describedby={allError ? 'sign-out-all-error' : undefined}
          className="btn-primary flex min-h-11 flex-1 items-center justify-center gap-1.5 bg-berry py-2 text-xs hover:bg-berry/90"
        >
          {sendingAll && (
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-paper/90">
              <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
            </span>
          )}
          {sendingAll ? copy.signingOutAll : copy.signOutAllConfirm}
        </button>
      </div>
    </Modal>
    </>
  );
};
