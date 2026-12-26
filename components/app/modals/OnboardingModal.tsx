'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { Check, Sparkles, X } from '@/components/icons';
import { Modal } from '@/components/ui/Modal';
import { ImageUploadField } from '@/components/app/ImageUploadField';
import { avatarImage } from '@/lib/images';
import { AVATAR_PRESETS } from '@/lib/avatars';
import { SWEDISH_CITIES } from '@/lib/cities';
import { interestLabel, Language } from '@/lib/i18n';
import { User } from '@/lib/types';

const SUGGESTED_INTERESTS = [
  'Coffee / Fika',
  'Persian music',
  'Poetry',
  'Nature',
  'Board games',
  'Cinema',
  'Food & Cooking',
  'Tech & Startups',
  'Sports',
  'Design',
];

const LANGUAGE_OPTIONS = ['FA', 'SV', 'EN'];

interface OnboardingModalProps {
  open: boolean;
  user: User;
  lang: Language;
  onComplete: (updates: Partial<User> & { onboardingCompleted?: boolean }) => Promise<void> | void;
  onSkip: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  user,
  lang,
  onComplete,
  onSkip,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [city, setCity] = useState(user.city || '');
  const [interests, setInterests] = useState<string[]>(
    Array.isArray(user.interests) ? user.interests : []
  );
  const [languages, setLanguages] = useState<string[]>(
    Array.isArray(user.languages) && user.languages.length > 0 ? user.languages : ['FA', 'SV', 'EN']
  );
  const [avatarUrl, setAvatarUrl] = useState(
    user.avatarUrl || '/assets/images/avatar-placeholder.png'
  );
  const [bio, setBio] = useState(user.bio || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setCity(user.city || '');
    setInterests(Array.isArray(user.interests) ? user.interests : []);
    setLanguages(
      Array.isArray(user.languages) && user.languages.length > 0 ? user.languages : ['FA', 'SV', 'EN']
    );
    setAvatarUrl(user.avatarUrl || '/assets/images/avatar-placeholder.png');
    setBio(user.bio || '');
  }, [open, user]);

  if (!open) return null;

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await onComplete({
        ...(city ? { city } : {}),
        interests,
        languages: languages.length > 0 ? languages : ['FA', 'SV', 'EN'],
        avatarUrl,
        bio: bio.trim(),
        onboardingCompleted: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const title =
    lang === 'fa'
      ? 'خوش آمدید به تیل‌ساماناس'
      : lang === 'sv'
        ? 'Välkommen till Tillsamanas'
        : 'Welcome to Tillsamanas';

  return (
    <Modal open={open} onClose={onSkip} label={title} panelClassName="max-w-md p-6">
      <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-ink">{title}</h2>
            <p className="text-[11px] text-ink/60">
              {lang === 'fa'
                ? `مرحله ${step} از ۳`
                : lang === 'sv'
                  ? `Steg ${step} av 3`
                  : `Step ${step} of 3`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSkip}
          aria-label={lang === 'fa' ? 'رد کردن' : lang === 'sv' ? 'Hoppa över' : 'Skip'}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-raised text-ink/70 hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Step progress bar */}
      <div className="mb-5 grid grid-cols-3 gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className={`h-1.5 rounded-full transition ${n <= step ? 'bg-brand' : 'bg-line'}`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-ink">
            {lang === 'fa'
              ? '۱. در کدام شهر سوئد هستید؟'
              : lang === 'sv'
                ? '1. Vilken stad bor du i?'
                : '1. Which city in Sweden are you in?'}
          </h3>
          <p className="text-xs text-ink/65">
            {lang === 'fa'
              ? 'انتخاب شهر باعث می‌شود رویدادها و اعضای نزدیک شما دقیق‌تر نمایش داده شوند.'
              : lang === 'sv'
                ? 'Din stad hjälper oss att visa rätt evenemang och medlemmar i närheten.'
                : 'Your city helps us show nearby gatherings and members around you.'}
          </p>
          <select
            aria-label={lang === 'fa' ? 'شهر' : lang === 'sv' ? 'Stad' : 'City'}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full rounded-xl border border-line bg-raised px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
          >
            <option value="">
              {lang === 'fa' ? 'انتخاب شهر…' : lang === 'sv' ? 'Välj stad…' : 'Choose a city…'}
            </option>
            {SWEDISH_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-ink">
            {lang === 'fa'
              ? '۲. علاقه‌مندی‌ها و زبان‌های شما'
              : lang === 'sv'
                ? '2. Dina intressen och språk'
                : '2. Your interests & languages'}
          </h3>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_INTERESTS.map((interest) => {
              const selected = interests.includes(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleItem(interests, interest, setInterests)}
                  className={`min-h-11 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'border-brand bg-brand text-white'
                      : 'border-line bg-raised text-ink/75 hover:border-brand/50'
                  }`}
                >
                  {interestLabel(interest, lang)}
                </button>
              );
            })}
          </div>
          <div className="pt-2">
            <span className="mb-2 block text-xs font-semibold text-ink/70">
              {lang === 'fa' ? 'زبان‌ها' : lang === 'sv' ? 'Språk' : 'Languages'}
            </span>
            <div className="flex gap-2">
              {LANGUAGE_OPTIONS.map((code) => {
                const selected = languages.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleItem(languages, code, setLanguages)}
                    className={`min-h-11 rounded-lg border px-3.5 py-1.5 text-xs font-bold transition ${
                      selected
                        ? 'border-ink bg-ink text-paper'
                        : 'border-line bg-raised text-ink/70'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-ink">
            {lang === 'fa'
              ? '۳. عکس پروفایل و معرفی کوتاه'
              : lang === 'sv'
                ? '3. Profilbild och kort presentation'
                : '3. Profile photo & short bio'}
          </h3>
          <div className="flex items-center gap-3">
            <Image
              {...avatarImage(avatarUrl)}
              alt=""
              width={56}
              height={56}
              className="h-14 w-14 rounded-full border border-line object-cover"
            />
            <ImageUploadField
              kind="avatar"
              lang={lang}
              currentUrl={avatarUrl}
              onUploaded={setAvatarUrl}
              compact
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {AVATAR_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                aria-pressed={avatarUrl === preset}
                aria-label={
                  lang === 'fa'
                    ? `انتخاب تصویر ${idx + 1}`
                    : lang === 'sv'
                      ? `Välj bild ${idx + 1}`
                      : `Choose avatar ${idx + 1}`
                }
                onClick={() => setAvatarUrl(preset)}
                className={`shrink-0 rounded-full border-2 ${
                  avatarUrl === preset ? 'border-brand' : 'border-line opacity-75'
                }`}
              >
                <Image src={preset} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            maxLength={400}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            aria-label={lang === 'fa' ? 'معرفی کوتاه' : lang === 'sv' ? 'Kort presentation' : 'Short bio'}
            placeholder={
              lang === 'fa'
                ? 'چند خط درباره خودتان بنویسید…'
                : lang === 'sv'
                  ? 'Berätta kort om dig själv…'
                  : 'Write a short intro about yourself…'
            }
            className="w-full resize-none rounded-xl border border-line bg-raised px-3.5 py-2.5 text-xs text-ink focus:border-brand focus:outline-none"
          />
        </div>
      )}

      <div className="mt-6 flex items-center justify-between gap-2 border-t border-line pt-4">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            className="btn-ghost min-h-11 px-4 py-2 text-xs"
          >
            {lang === 'fa' ? 'قبلی' : lang === 'sv' ? 'Tillbaka' : 'Back'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onSkip}
            className="min-h-11 px-2 text-xs font-semibold text-ink/60 hover:text-ink"
          >
            {lang === 'fa' ? 'فعلاً رد کن' : lang === 'sv' ? 'Hoppa över' : 'Skip for now'}
          </button>
        )}

        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
            className="btn-primary min-h-11 px-5 py-2 text-xs"
          >
            {lang === 'fa' ? 'مرحله بعد' : lang === 'sv' ? 'Nästa' : 'Next'}
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleFinish()}
            className="btn-primary inline-flex min-h-11 items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-60"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>
              {lang === 'fa' ? 'تکمیل پروفایل' : lang === 'sv' ? 'Slutför profil' : 'Finish setup'}
            </span>
          </button>
        )}
      </div>
    </Modal>
  );
};
