'use client';

import React from 'react';
import Image from 'next/image';
import { X, CheckCircle, MapPin, Ticket, Coffee, Ban, Flag } from '@/components/icons';
import { User } from '@/lib/types';
import { avatarImage } from '@/lib/images';
import { DICTIONARY, Language, interestLabel } from '@/lib/i18n';
import { formatDistance } from '@/lib/location';
import { Modal } from '@/components/ui/Modal';

interface UserProfileModalProps {
  user: User | null;
  onClose: () => void;
  onInviteToEvent: (user: User) => void;
  onSuggestPlan: (user: User) => void;
  onBlock?: (userId: string, blocked: boolean) => void;
  onReport?: (user: User) => void;
  lang: Language;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  user,
  onClose,
  onInviteToEvent,
  onSuggestPlan,
  onBlock,
  onReport,
  lang,
}) => {
  if (!user) return null;
  const t = DICTIONARY[lang];
  const cityLabel = user.city || (lang === 'fa' ? 'نامعلوم' : lang === 'sv' ? 'Okänd' : 'Unknown');
  const distance = formatDistance(user.distanceKm, lang);

  return (
    <Modal
      open={!!user}
      onClose={onClose}
      label={user.name}
      panelClassName="max-w-md max-h-[90vh] overflow-y-auto animate-scale-up"
    >
        <button
          onClick={onClose}
          aria-label={lang === 'fa' ? 'بستن' : lang === 'sv' ? 'Stäng' : 'Close'}
          className="absolute top-4 end-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-paper/90 shadow-md backdrop-blur-md transition hover:bg-paper"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Profile Header Media */}
        <div className="relative h-64 w-full bg-ink/10">
          <Image
            {...avatarImage(user.avatarUrl)}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, 448px"
            className="object-cover rounded-t-2xl"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/25 to-transparent" />
          <div className="absolute bottom-4 start-5 end-5 flex items-end justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-2xl font-extrabold text-paper">
                  {user.name}
                  {user.age ? `, ${user.age}` : ''}
                </h3>
                {user.isVerified && (
                  <CheckCircle className="w-5 h-5" />
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-saffron-light mt-0.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  {cityLabel}
                  {distance
                    ? ` · ${distance.value}${distance.suffix ? ` ${distance.suffix}` : ''}`
                    : ''}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Body */}
        <div className="p-5 pt-3">
          <p className="text-sm text-ink/80 leading-relaxed mb-4">{user.bio}</p>

          {/* Interests */}
          <div className="mb-5">
            <span className="text-xs font-semibold text-ink/70 block mb-2">
              {lang === 'fa' ? 'علاقه‌مندی‌ها' : lang === 'sv' ? 'Intressen' : 'Interests'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(Array.isArray(user.interests) ? user.interests : []).map((interest, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 bg-ink/5 border border-line rounded-full text-xs text-ink/75"
                >
                  {interestLabel(interest, lang)}
                </span>
              ))}
            </div>
          </div>

          {/* Languages */}
          {user.languages && (
            <div className="mb-6">
              <span className="text-xs font-semibold text-ink/70 block mb-1.5">
                {lang === 'fa' ? 'زبان‌ها' : lang === 'sv' ? 'Språk' : 'Languages'}
              </span>
              <div className="flex gap-1.5">
                {(Array.isArray(user.languages) ? user.languages : []).map((lng, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 bg-saffron/10 border border-saffron/30 text-brand text-[11px] font-bold rounded"
                  >
                    {lng}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Actions. A blocked member cannot receive an invite or a plan. */}
          {!user.isBlockedByMe && (
          <div className="flex gap-2.5 pt-2">
            <button
              onClick={() => {
                onClose();
                onInviteToEvent(user);
              }}
              className="flex-1 py-3 px-4 rounded-xl bg-raised hover:bg-surface border border-line text-ink text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <Ticket className="w-4 h-4" />
              <span>{t.inviteToEvent}</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onSuggestPlan(user);
              }}
              className="flex-1 py-3 px-4 rounded-xl btn-primary text-ink text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-ink/10 transition"
            >
              <Coffee className="w-4 h-4" />
              <span>{t.suggestPlan}</span>
            </button>
          </div>
          )}

          <div className="mt-3 flex items-center justify-center gap-4 border-t border-line pt-3 text-[11px] font-semibold text-ink/65">
            {onBlock && (
              <button
                type="button"
                onClick={() => {
                  const next = !user.isBlockedByMe;
                  const confirmed = window.confirm(
                    next
                      ? lang === 'fa'
                        ? 'این کاربر بلاک شود؟ دیگر پروفایل یا پیام‌های او را نمی‌بینید.'
                        : lang === 'sv'
                          ? 'Blockera den här medlemmen? Du ser inte längre profilen eller meddelandena.'
                          : 'Block this member? You will no longer see their profile or messages.'
                      : lang === 'fa'
                        ? 'بلاک این کاربر برداشته شود؟'
                        : lang === 'sv'
                          ? 'Häv blockeringen för den här medlemmen?'
                          : 'Unblock this member?'
                  );
                  if (confirmed) onBlock(user.id, next);
                }}
                className="group inline-flex items-center gap-1 hover:text-berry"
              >
                <Ban className="icon-quiet h-3.5 w-3.5" aria-hidden="true" />
                {user.isBlockedByMe
                  ? lang === 'fa'
                    ? 'برداشتن بلاک'
                    : lang === 'sv'
                      ? 'Häv blockeringen'
                      : 'Unblock'
                  : lang === 'fa'
                    ? 'بلاک کردن'
                    : lang === 'sv'
                      ? 'Blockera'
                      : 'Block'}
              </button>
            )}
            {onReport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReport(user);
                }}
                className="group inline-flex items-center gap-1 hover:text-berry"
              >
                <Flag className="icon-quiet h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'fa'
                  ? 'گزارش پروفایل'
                  : lang === 'sv'
                    ? 'Anmäl profil'
                    : 'Report profile'}
              </button>
            )}
          </div>
        </div>
    </Modal>
  );
};
