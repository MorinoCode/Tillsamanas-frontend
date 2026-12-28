'use client';

import React, { useEffect, useState } from 'react';
import { X } from '@/components/icons';
import { User } from '@/lib/types';
import { DICTIONARY, Language } from '@/lib/i18n';
import {
  disableWebPushNotifications,
  enableWebPushNotifications,
  getWebPushStatus,
} from '@/lib/pushNotifications';
import { SessionManager } from '@/components/app/SessionManager';
import { BlockedMembers } from '@/components/app/BlockedMembers';
import { Modal } from '@/components/ui/Modal';
import { ProfileAccountCopy } from './profileCopy';

interface ProfileSettingsModalProps {
  open: boolean;
  user: User;
  lang: Language;
  accountCopy: ProfileAccountCopy;
  onClose: () => void;
  onTogglePrivateMode: (enabled: boolean) => void;
  onUpdateProfile?: (partial: Partial<User>) => void;
  onOpenEmailChange: () => void;
  onOpenPasswordChange: () => void;
  onEditProfile: () => void;
  onLogoutAll: () => Promise<'success' | 'expired' | 'failed'>;
  onSessionEnded: () => void;
  onBlockChange?: (userId: string, blocked: boolean) => Promise<boolean>;
}

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  open,
  user,
  lang,
  accountCopy,
  onClose,
  onTogglePrivateMode,
  onUpdateProfile,
  onOpenEmailChange,
  onOpenPasswordChange,
  onEditProfile,
  onLogoutAll,
  onSessionEnded,
  onBlockChange,
}) => {
  const t = DICTIONARY[lang];
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [pushState, setPushState] = useState<'loading' | 'unsupported' | 'denied' | 'subscribed' | 'unsubscribed'>('loading');
  const [togglingPush, setTogglingPush] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getWebPushStatus().then((status) => {
      if (active) setPushState(status);
    });
    return () => {
      active = false;
    };
  }, [open]);

  const handleTogglePush = async () => {
    if (togglingPush || pushState === 'unsupported' || pushState === 'loading') return;
    setTogglingPush(true);
    setPushStatus(null);
    try {
      if (pushState === 'subscribed') {
        const disabled = await disableWebPushNotifications();
        if (disabled) {
          setPushState('unsubscribed');
          setPushStatus(
            lang === 'fa'
              ? 'اعلان‌های فوری (Push) غیرفعال شد.'
              : lang === 'sv'
                ? 'Push-aviseringar är nu avstängda.'
                : 'Push notifications disabled.'
          );
        } else {
          setPushStatus(
            lang === 'fa'
              ? 'غیرفعال‌سازی پوش نوتیفیکیشن ناموفق بود.'
              : lang === 'sv'
                ? 'Kunde inte stänga av push-aviseringar.'
                : 'Could not disable push notifications.'
          );
        }
        return;
      }

      const res = await enableWebPushNotifications();
      if (res.ok) {
        setPushState('subscribed');
        setPushStatus(
          lang === 'fa'
            ? 'اعلان‌های فوری (Push) فعال شد.'
            : lang === 'sv'
              ? 'Push-aviseringar är nu aktiva.'
              : 'Push notifications enabled.'
        );
      } else if (res.reason === 'denied') {
        setPushState('denied');
        setPushStatus(
          lang === 'fa'
            ? 'اجازه اعلان در مرورگر رد شده است.'
            : lang === 'sv'
              ? 'Aviseringar blockerades i webbläsaren.'
              : 'Notification permission was denied.'
        );
      } else {
        setPushStatus(
          lang === 'fa'
            ? 'پوش نوتیفیکیشن در این دستگاه یا سرور فعال نیست.'
            : lang === 'sv'
              ? 'Push-aviseringar är inte tillgängliga här ännu.'
              : 'Push notifications are not available here yet.'
        );
      }
    } finally {
      setTogglingPush(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      label={accountCopy.settingsTitle}
      overlayClassName="animate-fade-in"
      panelClassName="max-h-[calc(100dvh-2rem)] max-w-sm overflow-y-auto p-5"
    >
      <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
        <h3 className="text-sm font-bold text-ink">{accountCopy.settingsTitle}</h3>
        <button
          onClick={onClose}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-raised text-ink/70 hover:text-ink"
          aria-label={accountCopy.settingsClose}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="block font-bold text-ink">{accountCopy.settingsPrivate}</span>
            <span className="text-[11px] text-ink/65">{accountCopy.settingsPrivateHint}</span>
          </div>
          <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-end">
            <input
              type="checkbox"
              checked={!!user.isPrivateMode}
              onChange={(e) => onTogglePrivateMode(e.target.checked)}
              aria-label={accountCopy.settingsPrivate}
              className="h-4 w-4 accent-brand"
            />
          </label>
        </div>

        {onUpdateProfile && (
          <>
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="block font-bold text-ink">{accountCopy.settingsEmail}</span>
                <span className="text-[11px] text-ink/65">{accountCopy.settingsEmailHint}</span>
              </div>
              <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-end">
                <input
                  type="checkbox"
                  checked={user.emailNotifications !== false}
                  onChange={(e) => onUpdateProfile({ emailNotifications: e.target.checked })}
                  aria-label={accountCopy.settingsEmail}
                  className="h-4 w-4 accent-brand"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="block font-bold text-ink">{accountCopy.settingsReminders}</span>
                <span className="text-[11px] text-ink/65">{accountCopy.settingsRemindersHint}</span>
              </div>
              <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-end">
                <input
                  type="checkbox"
                  checked={user.eventReminders !== false}
                  onChange={(e) => onUpdateProfile({ eventReminders: e.target.checked })}
                  aria-label={accountCopy.settingsReminders}
                  className="h-4 w-4 accent-brand"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="block font-bold text-ink">{accountCopy.settingsDigest}</span>
                <span className="text-[11px] text-ink/65">{accountCopy.settingsDigestHint}</span>
              </div>
              <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-end">
                <input
                  type="checkbox"
                  checked={user.weeklyDigest === true && user.emailNotifications !== false}
                  disabled={user.emailNotifications === false}
                  onChange={(e) => onUpdateProfile({ weeklyDigest: e.target.checked })}
                  aria-label={accountCopy.settingsDigest}
                  className="h-4 w-4 accent-brand"
                />
              </label>
            </div>
          </>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <div className="min-w-0">
            <span className="block font-bold text-ink">{t.emailChange.settingsLabel}</span>
            <span className="block truncate font-mono text-[11px] text-ink/65" dir="ltr">
              {user.email || '—'}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenEmailChange}
            className="btn-ghost min-h-11 shrink-0 px-3 py-2 text-xs"
          >
            {t.emailChange.action}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <div className="min-w-0">
            <span className="block font-bold text-ink">{t.changePassword.settingsLabel}</span>
            <span className="block text-[11px] leading-5 text-ink/65">
              {t.changePassword.settingsHint}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenPasswordChange}
            className="btn-ghost min-h-11 shrink-0 px-3 py-2 text-xs"
          >
            {t.changePassword.action}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <div className="min-w-0">
            <span className="block font-bold text-ink">
              {lang === 'fa' ? 'پوش نوتیفیکیشن' : lang === 'sv' ? 'Push-aviseringar' : 'Push notifications'}
            </span>
            <span className="block text-[11px] leading-5 text-ink/65">
              {lang === 'fa'
                ? 'درخواست حضور، جواب میزبان و جای خالی از لیست انتظار'
                : lang === 'sv'
                  ? 'Förfrågningar om plats, värdens svar och plats från väntelistan'
                  : 'Join requests, host answers and waitlist places'}
            </span>
            {pushStatus && (
              <span role="status" className="mt-1 block text-[10px] text-ink/70">
                {pushStatus}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={togglingPush || pushState === 'unsupported' || pushState === 'loading'}
            onClick={() => void handleTogglePush()}
            className="btn-ghost min-h-11 shrink-0 px-3 py-2 text-xs disabled:opacity-50"
          >
            {pushState === 'subscribed'
              ? lang === 'fa'
                ? 'غیرفعال‌سازی'
                : lang === 'sv'
                  ? 'Stäng av'
                  : 'Disable'
              : lang === 'fa'
                ? 'فعال‌سازی'
                : lang === 'sv'
                  ? 'Aktivera'
                  : 'Enable'}
          </button>
        </div>

        <SessionManager lang={lang} onLogoutAll={onLogoutAll} onSessionEnded={onSessionEnded} />

        {onBlockChange && <BlockedMembers lang={lang} onBlockChange={onBlockChange} />}

        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="block font-bold text-ink">{accountCopy.settingsVersion}</span>
            <span className="font-mono text-[11px] text-ink/65">
              v{process.env.NEXT_PUBLIC_APP_VERSION || '0.1.0'}
            </span>
          </div>
        </div>

        <div className="flex gap-2 border-t border-line pt-3">
          <button onClick={onEditProfile} className="btn-ghost min-h-11 flex-1 py-2 text-xs">
            {accountCopy.settingsEditDetails}
          </button>
          <button onClick={onClose} className="btn-primary min-h-11 flex-1 py-2 text-xs">
            {accountCopy.settingsCloseButton}
          </button>
        </div>
      </div>
    </Modal>
  );
};
