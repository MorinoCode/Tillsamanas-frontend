'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Download,
  LogOut,
  Mail,
  RefreshCw,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from '@/components/icons';
import { User } from '@/lib/types';
import { api } from '@/lib/api';
import { deliverFile } from '@/lib/fileDelivery';
import { DICTIONARY, Language, interestLabel } from '@/lib/i18n';
import { BrandMark } from '@/components/ui/BrandMark';
import { EmailChangeModal } from '@/components/app/modals/EmailChangeModal';
import { ChangePasswordModal } from '@/components/app/modals/ChangePasswordModal';
import { OnboardingModal } from '@/components/app/modals/OnboardingModal';
import { getProfileAccountCopy } from './profile/profileCopy';
import { ProfileIdentityCard } from './profile/ProfileIdentityCard';
import { ProfileSettingsModal } from './profile/ProfileSettingsModal';
import { DeleteAccountModal } from './profile/DeleteAccountModal';

interface ProfileTabProps {
  user: User;
  eventsCount: number;
  onEditProfile: () => void;
  onTogglePrivateMode: (enabled: boolean) => void;
  onToggleHosting: (enabled: boolean) => void;
  onUpdateProfile?: (partial: Partial<User> & { onboardingCompleted?: boolean }) => Promise<void> | void;
  onOpenAuthModal?: (mode?: 'login' | 'register') => void;
  onLogout?: () => void;
  /** Revoke every session, including this one, after server confirmation. */
  onLogoutAll: () => Promise<'success' | 'expired' | 'failed'>;
  /** Reset this tab after the API revoked its current session. */
  onSessionEnded: () => void;
  /** Shared safety action; refreshes discovery when a block is reversed. */
  onBlockChange?: (userId: string, blocked: boolean) => Promise<boolean>;
  /** The account is gone; reset the session without a second network call. */
  onAccountDeleted?: () => void;
  lang: Language;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  user,
  eventsCount,
  onEditProfile,
  onTogglePrivateMode,
  onToggleHosting,
  onUpdateProfile,
  onOpenAuthModal,
  onLogout,
  onLogoutAll,
  onSessionEnded,
  onBlockChange,
  onAccountDeleted,
  lang,
}) => {
  const t = DICTIONARY[lang];
  const cityLabel = user.city || (lang === 'fa' ? 'نامعلوم' : lang === 'sv' ? 'Okänd' : 'Unknown');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [emailChangeOpen, setEmailChangeOpen] = useState(false);
  const [passwordChangeOpen, setPasswordChangeOpen] = useState(false);
  const settingsTriggerRef = useRef<HTMLButtonElement>(null);
  // A data export started by a previous member must not download onto the
  // shared device after sign-out or an account switch in the same tab.
  const mountedRef = useRef(true);
  const userIdRef = useRef(user.id);
  userIdRef.current = user.id;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const closePasswordChange = () => {
    setPasswordChangeOpen(false);
    window.requestAnimationFrame(() => settingsTriggerRef.current?.focus());
  };

  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationError, setVerificationError] = useState(false);
  const [resending, setResending] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [accountNotice, setAccountNotice] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const accountCopy = useMemo(() => getProfileAccountCopy(lang), [lang]);

  const handleResendVerification = async () => {
    setResending(true);
    setVerificationError(false);
    const result = await api.resendVerification(lang);
    setResending(false);
    setVerificationSent(result.sent || result.alreadyVerified);
    setVerificationError(!result.sent && !result.alreadyVerified);
  };

  const handleExport = async () => {
    const exportUserId = user.id;
    const isCurrentExport = () => mountedRef.current && userIdRef.current === exportUserId;
    setExporting(true);
    setAccountNotice(null);
    const data = await api.exportData();
    if (!isCurrentExport()) {
      if (mountedRef.current) setExporting(false);
      return;
    }
    setExporting(false);
    if (!data) {
      setAccountNotice(accountCopy.exportFailed);
      return;
    }
    const result = await deliverFile(data, accountCopy.exportTitle);
    if (!isCurrentExport()) return;
    if (result === 'failed') setAccountNotice(accountCopy.exportFailed);
    else if (result === 'done') setAccountNotice(accountCopy.exportDone);
  };

  const handleHostReview = async () => {
    setReviewing(true);
    setReviewNotice(null);
    const result = await api.requestHostReview();
    setReviewing(false);
    setReviewNotice(result.success ? accountCopy.reviewSent : accountCopy.reviewFailed);
  };

  const hasPassword = user.hasPassword !== false;

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePassword) return;
    if (!hasPassword && deletePassword.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    setDeleteError(null);
    const result = hasPassword
      ? await api.deleteAccount(deletePassword, lang)
      : await api.deleteAccount({ confirmPhrase: deletePassword.trim().toUpperCase() }, lang);
    setDeleting(false);
    if (result.success) {
      setDeleteOpen(false);
      if (onAccountDeleted) onAccountDeleted();
      else onLogout?.();
    } else {
      setDeleteError(
        result.message?.toLowerCase().includes('password')
          ? accountCopy.wrongPassword
          : accountCopy.deleteFailed
      );
    }
  };

  const safeInterests = Array.isArray(user.interests)
    ? user.interests
    : typeof user.interests === 'string'
      ? (user.interests as string).split(',').map((s) => s.trim()).filter(Boolean)
      : [];

  const safeLanguages = Array.isArray(user.languages)
    ? user.languages
    : typeof user.languages === 'string'
      ? (user.languages as string).split(',').map((s) => s.trim()).filter(Boolean)
      : ['FA', 'SV', 'EN'];

  const toggleTrack = (checked: boolean, onChange: (v: boolean) => void, label: string) => (
    <label className="relative inline-flex min-h-11 cursor-pointer items-center">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
        aria-label={label}
      />
      <span className="relative h-6 w-11 rounded-full bg-ink/15 shadow-inner transition peer-checked:bg-brand peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand after:absolute after:start-[3px] after:top-[3px] after:h-[18px] after:w-[18px] after:rounded-full after:border after:border-ink/10 after:bg-surface after:shadow-sm after:transition-all after:content-[''] peer-checked:after:start-[calc(100%-21px)]" />
    </label>
  );

  return (
    <div className="mx-auto max-w-xl space-y-4 pb-16">
      {/* Header bar */}
      <div className="flex items-center justify-between px-1 pb-2 pt-1">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" />
          <h1 className="display text-xl text-ink">{t.profileTitle}</h1>
        </div>

        <div className="flex items-center gap-2">
          {onOpenAuthModal && (
            <button
              onClick={() => onOpenAuthModal('login')}
              className="btn-ghost px-3 py-1.5 text-[11px]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{t.loginOrRegister}</span>
            </button>
          )}

          <button
            ref={settingsTriggerRef}
            onClick={() => setShowSettingsModal(true)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink/70 transition hover:border-ink/25 hover:text-ink"
            aria-label={accountCopy.settingsTitle}
            title={accountCopy.settingsTitle}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ProfileIdentityCard
        user={user}
        cityLabel={cityLabel}
        safeLanguages={safeLanguages}
        eventsCount={eventsCount}
        lang={lang}
        accountCopy={accountCopy}
        onEditProfile={onEditProfile}
        resending={resending}
        verificationSent={verificationSent}
        verificationError={verificationError}
        onResendVerification={handleResendVerification}
        reviewing={reviewing}
        reviewNotice={reviewNotice}
        onHostReview={handleHostReview}
      />

      {!user.onboardingCompletedAt && !user.city && onUpdateProfile && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand/25 bg-brand-wash p-4">
          <div>
            <h3 className="text-xs font-bold text-ink">
              {lang === 'fa'
                ? 'تکمیل سریع پروفایل در ۳ مرحله'
                : lang === 'sv'
                  ? 'Slutför din profil i 3 snabba steg'
                  : 'Finish setting up your profile in 3 steps'}
            </h3>
            <p className="mt-0.5 text-[11px] text-ink/70">
              {lang === 'fa'
                ? 'شهر، علایق و عکس خود را انتخاب کنید تا افراد و رویدادهای نزدیک دقیق‌تر نمایش داده شوند.'
                : lang === 'sv'
                  ? 'Välj stad, intressen och bild för bättre lokala rekommendationer.'
                  : 'Pick your city, interests and photo for personalized nearby events.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnboardingOpen(true)}
            className="btn-primary shrink-0 px-3.5 py-2 text-xs"
          >
            {lang === 'fa' ? 'شروع' : lang === 'sv' ? 'Starta' : 'Start'}
          </button>
        </div>
      )}

      {/* Bio */}
      <div className="rounded-2xl border border-line bg-surface p-5">
        <span className="eyebrow">{accountCopy.aboutMe}</span>
        <p className="mt-2 whitespace-pre-line text-xs leading-6 text-ink/70">
          {user.bio || accountCopy.noBio}
        </p>
      </div>

      {/* Interests */}
      <div className="rounded-2xl border border-line bg-surface p-5">
        <span className="eyebrow">{accountCopy.interests}</span>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {safeInterests.length > 0 ? (
            safeInterests.map((interest, idx) => (
              <span
                key={idx}
                className="rounded-[6px] border border-line bg-raised px-2.5 py-1 text-[11px] font-medium text-ink/75"
              >
                {interestLabel(interest, lang)}
              </span>
            ))
          ) : (
            <span className="text-xs text-ink/70">{accountCopy.noInterests}</span>
          )}
        </div>
      </div>

      {/* Privacy / hosting */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex items-center justify-between gap-4 border-b border-line p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-brand-wash">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink">{t.privateMode}</h3>
              <p className="text-[11px] leading-5 text-ink/65">{accountCopy.privateHint}</p>
            </div>
          </div>
          {toggleTrack(!!user.isPrivateMode, onTogglePrivateMode, t.privateMode)}
        </div>

        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-saffron-wash">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink">{t.hostingMode}</h3>
              <p className="text-[11px] leading-5 text-ink/65">{accountCopy.hostingHint}</p>
            </div>
          </div>
          {toggleTrack(!!user.isHosting, onToggleHosting, t.hostingMode)}
        </div>
      </div>

      {/* Account */}
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-5">
        <span className="eyebrow">{t.accountInfo}</span>
        <div className="flex items-center justify-between rounded-xl border border-line bg-raised p-3 text-xs text-ink/70">
          <span className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            <span>{t.email}</span>
          </span>
          <span className="break-all font-mono font-bold text-ink" dir="ltr">
            {user.email || '—'}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-semibold">
          {user.isVerified ? (
            <span className="inline-flex items-center gap-1 text-forest">
              <CheckCircle className="h-4 w-4" aria-hidden="true" />
              {accountCopy.verified}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-brand">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              {accountCopy.unverifiedTitle}
            </span>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-raised p-3">
            <h3 className="text-xs font-bold text-ink">{accountCopy.exportTitle}</h3>
            <p className="mt-1 text-[10px] leading-5 text-ink/65">{accountCopy.exportBody}</p>
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="btn-ghost mt-2 min-h-11 w-full justify-center py-2 text-[11px] disabled:opacity-50"
            >
              {exporting ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{accountCopy.export}</span>
            </button>
          </div>
          <div className="rounded-xl border border-berry/20 bg-berry/[0.04] p-3">
            <h3 className="text-xs font-bold text-berry">{accountCopy.deleteTitle}</h3>
            <p className="mt-1 text-[10px] leading-5 text-ink/65">{accountCopy.deleteBody}</p>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setDeletePassword('');
                setDeleteOpen(true);
              }}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[10px] border border-berry/25 bg-berry/10 py-2 text-[11px] font-bold text-berry transition hover:bg-berry/15"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {accountCopy.delete}
            </button>
          </div>
        </div>

        {accountNotice && (
          <p role="status" className="text-[11px] leading-5 text-ink/70">
            {accountNotice}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {onOpenAuthModal && (
            <button onClick={() => onOpenAuthModal('login')} className="btn-ghost min-h-11 flex-1 py-2.5 text-xs">
              <UserPlus className="h-3.5 w-3.5" />
              <span>{accountCopy.switchAccount}</span>
            </button>
          )}

          {onLogout && (
            <button
              onClick={onLogout}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] border border-berry/25 bg-berry/10 px-4 py-2.5 text-xs font-bold text-berry transition hover:bg-berry/15"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.logout}</span>
            </button>
          )}
        </div>
      </div>

      <ProfileSettingsModal
        open={showSettingsModal}
        user={user}
        lang={lang}
        accountCopy={accountCopy}
        onClose={() => setShowSettingsModal(false)}
        onTogglePrivateMode={onTogglePrivateMode}
        onUpdateProfile={onUpdateProfile}
        onOpenEmailChange={() => {
          setShowSettingsModal(false);
          setEmailChangeOpen(true);
        }}
        onOpenPasswordChange={() => {
          setShowSettingsModal(false);
          setPasswordChangeOpen(true);
        }}
        onEditProfile={() => {
          setShowSettingsModal(false);
          onEditProfile();
        }}
        onLogoutAll={onLogoutAll}
        onSessionEnded={onSessionEnded}
        onBlockChange={onBlockChange}
      />

      <ChangePasswordModal
        open={passwordChangeOpen}
        lang={lang}
        onClose={closePasswordChange}
      />

      <EmailChangeModal
        open={emailChangeOpen}
        currentEmail={user.email || ''}
        lang={lang}
        onClose={() => setEmailChangeOpen(false)}
      />

      <DeleteAccountModal
        open={deleteOpen}
        accountCopy={accountCopy}
        hasPassword={hasPassword}
        password={deletePassword}
        error={deleteError}
        deleting={deleting}
        onPasswordChange={setDeletePassword}
        onClose={() => setDeleteOpen(false)}
        onSubmit={handleDelete}
      />

      <OnboardingModal
        open={onboardingOpen}
        user={user}
        lang={lang}
        onSkip={() => setOnboardingOpen(false)}
        onComplete={async (updates) => {
          await onUpdateProfile?.(updates);
          setOnboardingOpen(false);
        }}
      />
    </div>
  );
};
