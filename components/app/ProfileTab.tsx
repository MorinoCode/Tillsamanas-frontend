'use client';

import React, { useRef, useState, useMemo } from 'react';
import Image from 'next/image';
import {
  AlertTriangle,
  CheckCircle,
  Download,
  Edit3,
  LogOut,
  Mail,
  MapPin,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { User } from '@/lib/types';
import { api } from '@/lib/api';
import { COUNTRY_LABEL, DICTIONARY, Language, interestLabel } from '@/lib/i18n';
import { BrandMark } from '@/components/ui/BrandMark';
import { EmailChangeModal } from '@/components/app/modals/EmailChangeModal';
import { ChangePasswordModal } from '@/components/app/modals/ChangePasswordModal';
import { SessionManager } from '@/components/app/SessionManager';
import { MfaSettings } from '@/components/app/MfaSettings';
import { BlockedMembers } from '@/components/app/BlockedMembers';
import { Modal } from '@/components/ui/Modal';

interface ProfileTabProps {
  user: User;
  eventsCount: number;
  onEditProfile: () => void;
  onTogglePrivateMode: (enabled: boolean) => void;
  onToggleHosting: (enabled: boolean) => void;
  onUpdateProfile?: (partial: Partial<User>) => void;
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
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const accountCopy = useMemo(() => (
    (lang === 'fa'
      ? {
          unverifiedTitle: 'ایمیل شما هنوز تأیید نشده است',
          unverifiedBody: 'نشان «تأییدشده» فقط پس از کلیک روی لینک ایمیل نمایش داده می‌شود.',
          resend: 'ارسال دوبارهٔ ایمیل تأیید',
          sent: 'اگر حسابت ایمیل تأییدنشده داشته باشد، لینک تازه ارسال شد.',
          resendFailed: 'ارسال ایمیل تأیید ناموفق بود. دوباره تلاش کنید.',
          requestReview: 'درخواست بازبینی دستی برای میزبانی',
          reviewSent: 'درخواست بازبینی ثبت شد؛ تیم آن را بررسی می‌کند.',
          reviewFailed: 'ثبت درخواست بازبینی ناموفق بود. دوباره تلاش کنید.',
          verified: 'ایمیل تأییدشده',
          exportTitle: 'دریافت نسخه‌ای از داده‌های من',
          exportBody: 'پروفایل، RSVPها، دعوت‌ها و پیام‌ها به‌صورت یک فایل JSON.',
          export: 'دانلود داده‌ها',
          exportDone: 'فایل داده‌ها دانلود شد.',
          exportFailed: 'دریافت داده‌ها ناموفق بود. دوباره تلاش کنید.',
          deleteTitle: 'حذف حساب',
          deleteBody:
            'حساب و پروفایل شخصی‌ات ناشناس می‌شود. ایونت‌های آینده‌ات لغو و به مهمان‌ها اطلاع داده می‌شود؛ ایونت‌های گذشته با «عضو حذف‌شده» می‌مانند و گفت‌وگوهای مشترک برای طرف مقابل باقی می‌مانند، ولی پیام‌های تو حذف می‌شوند.',
          delete: 'حذف حساب من',
          deleteConfirmTitle: 'حذف حساب؟',
          deleteConfirmBody:
            'این کار برگشت‌پذیر نیست: پروفایل ناشناس می‌شود، ایونت‌های آینده لغو می‌شوند و پیام‌هایت حذف می‌شوند. برای تأیید رمز عبورت را وارد کن.',
          password: 'رمز عبور',
          cancel: 'انصراف',
          confirm: 'حذف برای همیشه',
          wrongPassword: 'رمز عبور درست نیست.',
          deleteFailed: 'حذف حساب ناموفق بود. دوباره تلاش کنید.',
          editProfile: 'ویرایش پروفایل',
          city: 'شهر',
          aboutMe: 'درباره من',
          noBio: 'توضیحی نوشته نشده است.',
          interests: 'علایق و سرگرمی‌ها',
          noInterests: 'هنوز علاقه‌مندی اضافه نشده است.',
          privateHint: 'پنهان‌سازی پروفایل از رادار افراد نزدیک',
          hostingHint: 'نمایش وضعیت آمادگی برای میزبانی ایونت‌ها',
          settingsTitle: 'تنظیمات تیل‌ساماناس',
          settingsClose: 'بستن تنظیمات',
          settingsPrivate: 'حالت خصوصی',
          settingsPrivateHint: 'پنهان از رادار افراد نزدیک',
          settingsEmail: 'ایمیل اطلاع‌رسانی',
          settingsEmailHint: 'دعوت‌ها، تغییر و لغو ایونت‌ها',
          settingsReminders: 'یادآوری ایونت',
          settingsRemindersHint: '۲۴ ساعت قبل از شروع',
          settingsVersion: 'نسخه وب‌اپلیکیشن',
          settingsEditDetails: 'ویرایش اطلاعات',
          settingsCloseButton: 'بستن',
          switchAccount: 'ورود به حسابی دیگر',
        }
      : lang === 'sv'
        ? {
            unverifiedTitle: 'Din e-post är inte bekräftad än',
            unverifiedBody: 'Märket »verifierad« visas först efter att du klickat på länken i mejlet.',
            resend: 'Skicka bekräftelsemejlet igen',
            sent: 'Om kontot har en obekräftad e-post har en ny länk skickats.',
            resendFailed: 'Det gick inte att skicka bekräftelsemejlet. Försök igen.',
            requestReview: 'Begär manuell granskning för värdskap',
            reviewSent: 'Granskningsbegäran är registrerad och teamet tittar på den.',
            reviewFailed: 'Det gick inte att skicka begäran. Försök igen.',
            verified: 'E-post bekräftad',
            exportTitle: 'Hämta en kopia av mina uppgifter',
            exportBody: 'Profil, anmälningar, inbjudningar och meddelanden som en JSON-fil.',
            export: 'Ladda ner uppgifterna',
            exportDone: 'Filen med uppgifterna laddades ner.',
            exportFailed: 'Det gick inte att hämta uppgifterna. Försök igen.',
            deleteTitle: 'Radera kontot',
            deleteBody:
              'Kontot och den personliga profilen anonymiseras. Dina kommande evenemang ställs in och gästerna meddelas; tidigare evenemang finns kvar med »tidigare medlem« och delade samtal finns kvar för den andra personen, men dina meddelanden tas bort.',
            delete: 'Radera mitt konto',
            deleteConfirmTitle: 'Radera kontot?',
            deleteConfirmBody:
              'Detta går inte att ångra: profilen anonymiseras, kommande evenemang ställs in och dina meddelanden tas bort. Ange lösenordet för att bekräfta.',
            password: 'Lösenord',
            cancel: 'Avbryt',
            confirm: 'Radera permanent',
            wrongPassword: 'Lösenordet stämmer inte.',
            deleteFailed: 'Det gick inte att radera kontot. Försök igen.',
            editProfile: 'Redigera profilen',
            city: 'Stad',
            aboutMe: 'Om mig',
            noBio: 'Ingen beskrivning har lagts till än.',
            interests: 'Intressen',
            noInterests: 'Inga intressen tillagda än.',
            privateHint: 'Dölj profilen i närhetsradarn',
            hostingHint: 'Visa att du är redo att vara värd',
            settingsTitle: 'Inställningar',
            settingsClose: 'Stäng inställningarna',
            settingsPrivate: 'Privat läge',
            settingsPrivateHint: 'Dold i närhetsradarn',
            settingsEmail: 'E-postaviseringar',
            settingsEmailHint: 'Inbjudningar, ändrade och inställda evenemang',
            settingsReminders: 'Evenemangspåminnelser',
            settingsRemindersHint: '24 timmar innan start',
            settingsVersion: 'Webbappens version',
            settingsEditDetails: 'Redigera uppgifterna',
            settingsCloseButton: 'Stäng',
            switchAccount: 'Byt konto',
          }
        : {
            unverifiedTitle: 'Your email is not confirmed yet',
            unverifiedBody: 'The “verified” badge appears only after you click the link in the email.',
            resend: 'Resend verification email',
            sent: 'If the account has an unconfirmed email, a fresh link has been sent.',
            resendFailed: 'Could not send the verification email. Please try again.',
            requestReview: 'Request manual hosting review',
            reviewSent: 'Your review request is queued; the team will look at it.',
            reviewFailed: 'Could not request a review. Please try again.',
            verified: 'Email confirmed',
            exportTitle: 'Get a copy of my data',
            exportBody: 'Profile, RSVPs, invitations and messages as one JSON file.',
            export: 'Download my data',
            exportDone: 'Your data file was downloaded.',
            exportFailed: 'Could not fetch your data. Please try again.',
            deleteTitle: 'Delete account',
            deleteBody:
              'Your account and personal profile are anonymised. Upcoming events you host are cancelled and guests are notified; past events remain with a “former member” host and shared conversations stay for the other person, while your messages are removed.',
            delete: 'Delete my account',
            deleteConfirmTitle: 'Delete the account?',
            deleteConfirmBody:
              'This cannot be undone: your profile is anonymised, upcoming events are cancelled and your messages are removed. Enter your password to confirm.',
            password: 'Password',
            cancel: 'Cancel',
            confirm: 'Delete permanently',
            wrongPassword: 'That password is not correct.',
            deleteFailed: 'Could not delete the account. Please try again.',
            editProfile: 'Edit profile',
            city: 'City',
            aboutMe: 'About me',
            noBio: 'No bio added yet.',
            interests: 'Interests',
            noInterests: 'No interests listed yet.',
            privateHint: 'Hide your profile from the nearby radar',
            hostingHint: 'Show that you are ready to host',
            settingsTitle: 'Tillsamanas settings',
            settingsClose: 'Close settings',
            settingsPrivate: 'Private mode',
            settingsPrivateHint: 'Hidden from the nearby radar',
            settingsEmail: 'Email notifications',
            settingsEmailHint: 'Invites, changed and cancelled events',
            settingsReminders: 'Event reminders',
            settingsRemindersHint: '24 hours before it starts',
            settingsVersion: 'Web app version',
            settingsEditDetails: 'Edit details',
            settingsCloseButton: 'Close',
            switchAccount: 'Switch account',
          }
    )
  ), [lang]);

  const handleResendVerification = async () => {
    setResending(true);
    setVerificationError(false);
    const result = await api.resendVerification(lang);
    setResending(false);
    setVerificationSent(result.sent || result.alreadyVerified);
    setVerificationError(!result.sent && !result.alreadyVerified);
  };

  const handleExport = async () => {
    setExporting(true);
    setAccountNotice(null);
    const data = await api.exportData();
    setExporting(false);
    if (!data) {
      setAccountNotice(accountCopy.exportFailed);
      return;
    }
    const url = URL.createObjectURL(data.blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = data.filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setAccountNotice(accountCopy.exportDone);
  };

  const handleHostReview = async () => {
    setReviewing(true);
    setReviewNotice(null);
    const result = await api.requestHostReview();
    setReviewing(false);
    setReviewNotice(result.success ? accountCopy.reviewSent : accountCopy.reviewFailed);
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePassword) return;
    setDeleting(true);
    setDeleteError(null);
    const result = await api.deleteAccount(deletePassword, lang);
    setDeleting(false);
    if (result.success) {
      setDeleteOpen(false);
      // The account is already erased. A second logout request can fail and
      // would leave the deleted member looking signed in.
      if (onAccountDeleted) onAccountDeleted();
      else onLogout?.();
      return;
    }
    setDeleteError(
      result.message?.toLowerCase().includes('password')
        ? accountCopy.wrongPassword
        : accountCopy.deleteFailed
    );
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
              <UserPlus className="h-3.5 w-3.5 text-brand" />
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

      {/* Identity card */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="tile-field h-16 w-full" aria-hidden="true" />
        <div className="-mt-10 flex flex-col items-center px-6 pb-6 text-center">
          <div className="relative mb-3.5">
            <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-brand/40 bg-raised p-1">
              <Image
                src={user.avatarUrl || '/assets/images/avatar-placeholder.png'}
                alt=""
                width={96}
                height={96}
                sizes="96px"
                priority
                className="h-full w-full rounded-full object-cover"
              />
            </div>
            {user.isVerified && (
              <div className="absolute bottom-0 end-0 rounded-full border border-line bg-surface p-0.5">
                <CheckCircle className="h-5 w-5 fill-lapis text-lapis" />
              </div>
            )}
          </div>

          <div className="mb-1 flex items-center gap-1.5">
            <h2 className="display text-xl text-ink">
              {user.name}
              {user.age ? `, ${user.age}` : ''}
            </h2>
            {user.isVerified && (
              <span className="stamp border-lapis/30 bg-lapis/10 text-lapis">{t.verified}</span>
            )}
          </div>

          <p className="mb-4 flex items-center justify-center gap-1 text-[11px] font-bold uppercase tracking-stamp text-brand">
            <MapPin className="h-3.5 w-3.5" />
            <span>{user.city ? `${user.city}, ${COUNTRY_LABEL[lang]}` : cityLabel}</span>
          </p>

          <button onClick={onEditProfile} className="btn-ghost mb-5 min-h-11 px-5 py-2 text-xs">
            <Edit3 className="h-3.5 w-3.5 text-brand" />
            <span>{accountCopy.editProfile}</span>
          </button>

          <div className="grid w-full grid-cols-3 divide-x divide-line border-t border-line pt-4 rtl:divide-x-reverse">
            <div className="px-2">
              <span className="block text-sm font-extrabold text-ink">{cityLabel}</span>
              <span className="text-[10px] font-semibold uppercase tracking-stamp text-ink/70">
                {accountCopy.city}
              </span>
            </div>
            <div className="px-2">
              <span className="block truncate text-sm font-extrabold text-ink">
                {safeLanguages.join(' · ')}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-stamp text-ink/70">
                {lang === 'fa' ? 'زبان‌ها' : lang === 'sv' ? 'Språk' : 'Languages'}
              </span>
            </div>
            <div className="px-2">
              <span className="block text-sm font-extrabold text-brand">
                {user.eventsJoinedCount ?? eventsCount}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-stamp text-ink/70">
                {t.eventsAttending}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* The badge is earned by confirming the email, so the banner waits for it. */}
      {user.isVerified ? (
        <div className="flex items-center gap-3.5 rounded-2xl border border-lapis/25 bg-lapis/[0.07] p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-lapis/15 text-lapis">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h3 className="mb-0.5 text-xs font-bold text-ink">{t.identityVerifiedBannerTitle}</h3>
            <p className="text-[11px] leading-5 text-ink/70">{t.identityVerifiedBannerDesc}</p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-saffron/30 bg-saffron-wash p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-saffron/20 text-saffron-ink">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="mb-0.5 text-xs font-bold text-ink">{accountCopy.unverifiedTitle}</h3>
              <p className="text-[11px] leading-5 text-ink/70">{accountCopy.unverifiedBody}</p>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resending}
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-[11px] font-bold text-brand hover:underline disabled:opacity-50"
              >
                {resending && <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />}
                {accountCopy.resend}
              </button>
              {verificationSent && (
                <p role="status" className="mt-1 text-[10px] leading-5 text-ink/70">
                  {accountCopy.sent}
                </p>
              )}
              {verificationError && (
                <p role="alert" className="mt-1 text-[10px] leading-5 text-berry">
                  {accountCopy.resendFailed}
                </p>
              )}
              {!user.canHostOverride && (
                <>
                  <button
                    type="button"
                    onClick={handleHostReview}
                    disabled={reviewing}
                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-[11px] font-bold text-ink/70 hover:text-ink hover:underline disabled:opacity-50"
                  >
                    {reviewing && <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />}
                    {accountCopy.requestReview}
                  </button>
                  {reviewNotice && (
                    <p role="status" className="mt-1 text-[10px] leading-5 text-ink/70">
                      {reviewNotice}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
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
            <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-brand-wash text-brand">
              <Shield className="h-4 w-4" />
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
            <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-saffron-wash text-saffron-ink">
              <Users className="h-4 w-4" />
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
            <Mail className="h-3.5 w-3.5 text-brand" />
            <span>{t.email}</span>
          </span>
          <span className="break-all font-mono font-bold text-ink" dir="ltr">
            {user.email || '—'}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-semibold">
          {user.isVerified ? (
            <span className="inline-flex items-center gap-1 text-forest">
              <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {accountCopy.verified}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-brand">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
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
                <Download className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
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
              <UserPlus className="h-3.5 w-3.5 text-brand" />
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

      {/* Settings dialog */}
      <Modal
        open={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        label={accountCopy.settingsTitle}
        overlayClassName="animate-fade-in"
        panelClassName="max-h-[calc(100dvh-2rem)] max-w-sm overflow-y-auto p-5"
      >
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <h3 className="text-sm font-bold text-ink">{accountCopy.settingsTitle}</h3>
              <button
                onClick={() => setShowSettingsModal(false)}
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
                  <span className="text-[11px] text-ink/65">
                    {accountCopy.settingsPrivateHint}
                  </span>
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
                      <span className="block font-bold text-ink">
                        {accountCopy.settingsEmail}
                      </span>
                      <span className="text-[11px] text-ink/65">
                        {accountCopy.settingsEmailHint}
                      </span>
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
                      <span className="block font-bold text-ink">
                        {accountCopy.settingsReminders}
                      </span>
                      <span className="text-[11px] text-ink/65">
                        {accountCopy.settingsRemindersHint}
                      </span>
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
                </>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <div className="min-w-0">
                  <span className="block font-bold text-ink">
                    {t.emailChange.settingsLabel}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-ink/65" dir="ltr">
                    {user.email || '—'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsModal(false);
                    setEmailChangeOpen(true);
                  }}
                  className="btn-ghost min-h-11 shrink-0 px-3 py-2 text-xs"
                >
                  {t.emailChange.action}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <div className="min-w-0">
                  <span className="block font-bold text-ink">
                    {t.changePassword.settingsLabel}
                  </span>
                  <span className="block text-[11px] leading-5 text-ink/65">
                    {t.changePassword.settingsHint}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsModal(false);
                    setPasswordChangeOpen(true);
                  }}
                  className="btn-ghost min-h-11 shrink-0 px-3 py-2 text-xs"
                >
                  {t.changePassword.action}
                </button>
              </div>

              <MfaSettings lang={lang} />

              <SessionManager
                lang={lang}
                onLogoutAll={onLogoutAll}
                onSessionEnded={onSessionEnded}
              />

              {onBlockChange && (
                <BlockedMembers lang={lang} onBlockChange={onBlockChange} />
              )}

              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="block font-bold text-ink">{accountCopy.settingsVersion}</span>
                  <span className="text-[11px] text-ink/65">{process.env.NEXT_PUBLIC_APP_VERSION}</span>
                </div>
                <span className="font-mono text-[11px] text-brand">2026.11</span>
              </div>

              <div className="flex gap-2 border-t border-line pt-3">
                <button
                  onClick={() => {
                    setShowSettingsModal(false);
                    onEditProfile();
                  }}
                  className="btn-ghost min-h-11 flex-1 py-2 text-xs"
                >
                  {accountCopy.settingsEditDetails}
                </button>
                <button
                  onClick={() => setShowSettingsModal(false)}
                  className="btn-primary min-h-11 flex-1 py-2 text-xs"
                >
                  {accountCopy.settingsCloseButton}
                </button>
              </div>
            </div>
      </Modal>

      <ChangePasswordModal
        open={passwordChangeOpen}
        lang={lang}
        onClose={closePasswordChange}
      />

      {/* Email changes need both inboxes; the settings row opens this form. */}
      <EmailChangeModal
        open={emailChangeOpen}
        currentEmail={user.email || ''}
        lang={lang}
        onClose={() => setEmailChangeOpen(false)}
      />

      {/* Deletion is confirmed with the password, never a single click. */}
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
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
            <p className="mt-1 text-[11px] leading-5 text-ink/70">{accountCopy.deleteConfirmBody}</p>
          </div>
        </div>
        <form onSubmit={handleDelete} className="space-y-3">
          {deleteError && (
            <p role="alert" className="rounded-lg border border-berry/20 bg-berry/10 p-2 text-[11px] text-berry">
              {deleteError}
            </p>
          )}
          <div>
            <label htmlFor="delete-password" className="mb-1 block text-[11px] font-semibold text-ink/75">
              {accountCopy.password}
            </label>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              required
              className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-xs text-ink outline-none focus:border-berry"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="btn-ghost min-h-11 flex-1 py-2 text-xs"
            >
              {accountCopy.cancel}
            </button>
            <button
              type="submit"
              disabled={deleting || !deletePassword}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-berry px-3 py-2 text-xs font-bold text-white transition hover:bg-berry/90 disabled:opacity-50"
            >
              {deleting && <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {accountCopy.confirm}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
