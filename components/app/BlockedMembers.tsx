'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Ban, RefreshCw } from '@/components/icons';
import { api } from '@/lib/api';
import type { Language } from '@/lib/i18n';
import type { User } from '@/lib/types';
import { avatarImage } from '@/lib/images';

interface BlockedCopy {
  title: string;
  description: string;
  manage: string;
  manageAria: string;
  hide: string;
  loading: string;
  failed: string;
  retry: string;
  empty: string;
  listLabel: string;
  unblock: string;
  unblocking: string;
  unblockFailed: string;
  confirm: string;
  unknownCity: string;
}

const COPY: Record<Language, BlockedCopy> = {
  fa: {
    title: 'اعضای بلاک‌شده',
    description:
      'افرادی که بلاک کرده‌اید. آن‌ها دیگر در افراد نزدیک، رویدادها و دعوت‌ها دیده نمی‌شوند.',
    manage: 'مدیریت',
    manageAria: 'مدیریت اعضای بلاک‌شده',
    hide: 'بستن فهرست',
    loading: 'در حال خواندن فهرست…',
    failed: 'خواندن فهرست بلاک‌شده‌ها ناموفق بود. دوباره تلاش کنید.',
    retry: 'تلاش دوباره',
    empty: 'هنوز کسی را بلاک نکرده‌اید.',
    listLabel: 'اعضای بلاک‌شده',
    unblock: 'رفع بلاک',
    unblocking: 'در حال رفع بلاک…',
    unblockFailed: 'رفع بلاک این عضو ناموفق بود. دوباره تلاش کنید.',
    confirm: 'بلاک {name} برداشته شود؟',
    unknownCity: 'شهر نامشخص',
  },
  sv: {
    title: 'Blockerade medlemmar',
    description:
      'Personer du har blockerat. De syns inte längre i närheten, evenemang eller inbjudningar.',
    manage: 'Hantera',
    manageAria: 'Hantera blockerade medlemmar',
    hide: 'Dölj listan',
    loading: 'Läser listan…',
    failed: 'Det gick inte att läsa blockerade medlemmar. Försök igen.',
    retry: 'Försök igen',
    empty: 'Du har inte blockerat någon än.',
    listLabel: 'Blockerade medlemmar',
    unblock: 'Häv blockering',
    unblocking: 'Häver blockering…',
    unblockFailed: 'Det gick inte att häva blockeringen. Försök igen.',
    confirm: 'Häv blockeringen för {name}?',
    unknownCity: 'Okänd stad',
  },
  en: {
    title: 'Blocked members',
    description:
      'People you blocked. They no longer appear in nearby, events or invitations.',
    manage: 'Manage',
    manageAria: 'Manage blocked members',
    hide: 'Hide list',
    loading: 'Loading blocked members…',
    failed: 'Could not load blocked members. Try again.',
    retry: 'Try again',
    empty: 'You have not blocked anyone yet.',
    listLabel: 'Blocked members',
    unblock: 'Unblock',
    unblocking: 'Unblocking…',
    unblockFailed: 'Could not unblock this member. Try again.',
    confirm: 'Unblock {name}?',
    unknownCity: 'Unknown city',
  },
};

function withName(template: string, name: string): string {
  return template.replace('{name}', name);
}

interface BlockedMembersProps {
  lang: Language;
  /** Uses the shared safety action so discovery refreshes after an unblock. */
  onBlockChange: (userId: string, blocked: boolean) => Promise<boolean>;
}

/**
 * The only place a member can see and reverse a block that did not happen in
 * a chat thread. Loads on demand so the settings dialog stays cheap, and keeps
 * load and action failures separate from a real empty list.
 */
export const BlockedMembers: React.FC<BlockedMembersProps> = ({ lang, onBlockChange }) => {
  const copy = COPY[lang];
  const [expanded, setExpanded] = useState(false);
  const [members, setMembers] = useState<User[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Hide/reopen can race a slow read. Only the newest request may publish its
  // rows, and a closed panel invalidates the request still in flight.
  const loadRequestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++loadRequestRef.current;
    setBusy('load');
    setLoadError(false);
    setLoaded(false);
    const rows = await api.getBlockedUsers();
    if (request !== loadRequestRef.current) return;
    setBusy(null);
    if (rows === null) {
      setLoadError(true);
      return;
    }
    setMembers(rows);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (expanded) void load();
    else loadRequestRef.current += 1;
    return () => {
      loadRequestRef.current += 1;
    };
  }, [expanded, load]);

  const open = () => {
    setLoadError(false);
    setActionError(null);
    setExpanded(true);
  };

  const unblock = async (member: User) => {
    if (!window.confirm(withName(copy.confirm, member.name))) return;
    setBusy(member.id);
    setActionError(null);
    const ok = await onBlockChange(member.id, false);
    setBusy(null);
    if (!ok) {
      setActionError(copy.unblockFailed);
      return;
    }
    // The shared action shows one global success toast and the row disappears;
    // do not announce the same result a second time inline.
    setMembers((previous) => previous.filter((row) => row.id !== member.id));
  };

  const disabled = busy !== null;

  return (
    <div id="blocked-members" className="border-t border-line pt-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <span id="blocked-members-title" className="block font-bold text-ink">
              {copy.title}
            </span>
            {!expanded && (
              <span className="block text-[11px] leading-5 text-ink/65">
                {copy.description}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => (expanded ? setExpanded(false) : open())}
          aria-expanded={expanded}
          aria-controls="blocked-members-panel"
          aria-label={expanded ? copy.hide : copy.manageAria}
          className="btn-ghost min-h-11 shrink-0 px-3 py-2 text-xs"
        >
          {expanded ? copy.hide : copy.manage}
        </button>
      </div>

      <div
        id="blocked-members-panel"
        role="region"
        aria-labelledby="blocked-members-title"
        aria-busy={busy === 'load'}
        hidden={!expanded}
        className="mt-3 space-y-3"
      >
          {!loaded && !loadError && (
            <p role="status" className="flex items-center gap-1.5 text-[11px] text-ink/65">
              <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
              {copy.loading}
            </p>
          )}

          {loadError && (
            <div className="rounded-lg border border-berry/20 bg-berry/10 p-2">
              <p role="alert" className="text-[11px] text-berry">
                {copy.failed}
              </p>
              <button
                type="button"
                onClick={() => void load()}
                disabled={disabled}
                className="mt-1 inline-flex min-h-11 items-center text-[11px] font-bold text-berry underline disabled:opacity-50"
              >
                {copy.retry}
              </button>
            </div>
          )}

          {actionError && (
            <p role="alert" className="text-[11px] text-berry">
              {actionError}
            </p>
          )}

          {loaded && members.length === 0 && (
            <p className="text-[11px] leading-5 text-ink/65">{copy.empty}</p>
          )}

          {loaded && members.length > 0 && (
            <ul aria-label={copy.listLabel} className="space-y-1.5">
              {members.map((member) => (
                <li
                  key={member.id}
                  className="rounded-lg border border-line bg-raised p-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <Image
                      {...avatarImage(member.avatarUrl)}
                      alt=""
                      width={36}
                      height={36}
                      sizes="36px"
                      className="h-9 w-9 shrink-0 rounded-full object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[11px] font-bold text-ink">
                        {member.name}
                      </p>
                      <p className="mt-0.5 break-words text-[10px] leading-4 text-ink/60">
                        {member.city || copy.unknownCity}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void unblock(member)}
                      disabled={disabled}
                      aria-label={`${copy.unblock}: ${member.name}`}
                      className="inline-flex min-h-11 max-w-[45%] shrink-0 items-center text-end text-[10px] font-bold text-berry hover:underline disabled:opacity-50"
                    >
                      {busy === member.id ? copy.unblocking : copy.unblock}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
};
