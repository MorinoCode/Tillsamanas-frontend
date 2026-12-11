'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, MonitorSmartphone, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import type { Language } from '@/lib/i18n';
import type { ActiveSession } from '@/lib/types';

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
  /** Reset this tab after the API revoked its current session. */
  onSessionEnded: () => void;
}

/**
 * Lean session list for the settings dialog. It loads only when opened, keeps
 * every action behind the authenticated API, and lets the transport broadcast
 * the sign-out to sibling tabs when the current session is revoked.
 */
export const SessionManager: React.FC<SessionManagerProps> = ({ lang, onSessionEnded }) => {
  const copy = COPY[lang];
  const [expanded, setExpanded] = useState(false);
  const [sessions, setSessions] = useState<ActiveSession[] | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setBusy('load');
    setError(false);
    const rows = await api.getSessions();
    setBusy(null);
    if (rows === null) {
      setError(true);
      return;
    }
    setSessions(rows);
  }, []);

  useEffect(() => {
    if (expanded) void loadSessions();
  }, [expanded, loadSessions]);

  const open = () => {
    setError(false);
    setNotice(null);
    setExpanded(true);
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
          <MonitorSmartphone className="h-4 w-4 text-brand" aria-hidden="true" />
          <div>
            <span className="block font-bold text-ink">{copy.active}</span>
            <span className="text-[11px] text-ink/65">{copy.description}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={open}
          aria-expanded={false}
          aria-controls="active-sessions"
          className="btn-ghost shrink-0 px-3 py-2 text-xs"
        >
          {copy.manage}
        </button>
      </div>
    );
  }

  return (
    <div id="active-sessions" className="space-y-3 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MonitorSmartphone className="h-4 w-4 text-brand" aria-hidden="true" />
          <span className="font-bold text-ink">{copy.active}</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          aria-expanded
          aria-controls="active-sessions"
          autoFocus
          className="text-[11px] font-bold text-ink/60 hover:text-ink"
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
            className="mt-1 text-[11px] font-bold text-berry underline disabled:opacity-50"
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
                    className="shrink-0 text-[10px] font-bold text-berry hover:underline disabled:opacity-50"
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
            className="flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-berry/20 bg-berry/[0.06] py-2 text-[11px] font-bold text-berry transition hover:bg-berry/10 disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {busy === 'others' ? copy.revokingOthers : copy.revokeOthers}
          </button>

          {others.length === 0 && (
            <p className="text-[10px] text-ink/60">{copy.noOthers}</p>
          )}
        </>
      )}
    </div>
  );
};
