'use client';

import React from 'react';
import Image from 'next/image';
import { CheckCircle, Mail, MapPin, Pencil, RefreshCw, ShieldCheck } from '@/components/icons';
import { User } from '@/lib/types';
import { avatarImage } from '@/lib/images';
import { COUNTRY_LABEL, DICTIONARY, Language } from '@/lib/i18n';
import { ProfileAccountCopy } from './profileCopy';

interface ProfileIdentityCardProps {
  user: User;
  cityLabel: string;
  safeLanguages: string[];
  eventsCount: number;
  lang: Language;
  accountCopy: ProfileAccountCopy;
  onEditProfile: () => void;
  resending: boolean;
  verificationSent: boolean;
  verificationError: boolean;
  onResendVerification: () => void;
  reviewing: boolean;
  reviewNotice: string | null;
  onHostReview: () => void;
}

export const ProfileIdentityCard: React.FC<ProfileIdentityCardProps> = ({
  user,
  cityLabel,
  safeLanguages,
  eventsCount,
  lang,
  accountCopy,
  onEditProfile,
  resending,
  verificationSent,
  verificationError,
  onResendVerification,
  reviewing,
  reviewNotice,
  onHostReview,
}) => {
  const t = DICTIONARY[lang];

  return (
    <>
      {/* Identity card */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="tile-field h-16 w-full" aria-hidden="true" />
        <div className="-mt-10 flex flex-col items-center px-6 pb-6 text-center">
          <div className="relative mb-3.5">
            <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-brand/40 bg-raised p-1">
              <Image
                {...avatarImage(user.avatarUrl)}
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
                <CheckCircle className="h-5 w-5" />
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
            <Pencil className="h-3.5 w-3.5" />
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
                onClick={onResendVerification}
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
                    onClick={onHostReview}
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
    </>
  );
};
