'use client';

import React, { useState } from 'react';
import NextImage from 'next/image';
import { DICTIONARY, Language, interestLabel } from '@/lib/i18n';
import { Users, ArrowLeft, ArrowRight, CheckCircle, RefreshCw } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { SWEDISH_CITIES } from '@/lib/cities';
import { AVATAR_PRESETS, PLACEHOLDER_AVATAR } from '@/lib/avatars';

const PRESET_INTERESTS = [
  'Coffee / Fika',
  'Persian music',
  'Poetry',
  'Design',
  'Nature',
  'Cinema',
  'Cooking',
  'Startup / Tech',
  'Hiking',
];

interface OnboardingStepsProps {
  lang: Language;
  onComplete: (data: {
    city: string;
    interests: string[];
    bio: string;
    avatarUrl: string;
  }) => Promise<void> | void;
}

export const OnboardingSteps: React.FC<OnboardingStepsProps> = ({
  lang,
  onComplete,
}) => {
  const t = DICTIONARY[lang];
  const isRtl = lang === 'fa';
  const backLabel = lang === 'fa' ? 'بازگشت' : lang === 'sv' ? 'Tillbaka' : 'Back';
  const nextLabel = lang === 'fa' ? 'ادامه' : lang === 'sv' ? 'Nästa' : 'Next';
  const skipPhotoLabel =
    lang === 'fa'
      ? 'می‌توانید بدون عکس ادامه دهید؛ به‌جای آن یک تصویر پیش‌فرض نمایش داده می‌شود.'
      : lang === 'sv'
        ? 'Du kan fortsätta utan foto; då visas en neutral platshållare.'
        : 'You can continue without a photo; a neutral placeholder is shown instead.';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [city, setCity] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [bio, setBio] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const toggleInterest = (tag: string) => {
    setSelectedInterests((prev) =>
      prev.includes(tag) ? prev.filter((i) => i !== tag) : [...prev, tag]
    );
  };

  // The UI offers Next only on steps 1-2 and Back only on steps 2-3, so the
  // final `else` needs no additional step check.
  const goNext = () => {
    if (step === 1) {
      if (!selectedInterests.length) return;
      setStep(2);
    } else {
      setStep(3);
    }
  };

  const goBack = () => {
    if (step === 2) setStep(1);
    else setStep(2);
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await onComplete({
        city,
        interests: selectedInterests,
        bio,
        avatarUrl,
      });
    } finally {
      // The provider closes the overlay on success; on failure the user can retry.
      setIsLoading(false);
    }
  };

  const stepLabel = () => {
    if (step === 1) return t.onboardingStep1;
    if (step === 2) return t.onboardingStep2;
    return t.onboardingStep3;
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8">
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center">
            <BrandMark className="h-10 w-10" />
          </div>
          <h2 id="onboarding-title" className="text-lg font-bold text-ink mb-1">
            {t.onboardingTitle}
          </h2>
          <p className="text-xs text-ink/70">{stepLabel()}</p>
        </div>

        <div
          className="mb-5 flex w-full items-center gap-1.5"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={3}
          aria-valuenow={step}
          aria-label={t.onboardingTitle}
        >
          {[1, 2, 3].map((s) => (
            <span
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                s <= step ? 'bg-saffron' : 'bg-ink/10'
              }`}
            />
          ))}
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-4 text-xs text-brand">
            <RefreshCw className="w-4 h-4 animate-spin mr-1.5" />
            {t.finishOnboarding}
          </div>
        )}

        {!isLoading && (
          <>
            {/* STEP 1: City + Interests */}
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="onboarding-city"
                    className="block text-xs font-medium text-ink/75 mb-1.5"
                  >
                    {t.pickYourCity}
                  </label>
                  <select
                    id="onboarding-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink focus:border-saffron outline-none"
                  >
                    <option value="">
                      {lang === 'fa'
                        ? 'شهر را انتخاب کنید'
                        : lang === 'sv'
                          ? 'Välj din stad'
                          : 'Choose your city'}
                    </option>
                    {SWEDISH_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p
                    id="onboarding-interests-label"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink/75"
                  >
                    <Users className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    {t.pickInterests}
                  </p>
                  <p id="onboarding-interests-hint" className="mb-3 text-[10px] text-ink/70">
                    {t.interestRequired}
                  </p>
                  <div
                    role="group"
                    aria-labelledby="onboarding-interests-label"
                    aria-describedby="onboarding-interests-hint"
                    className="flex flex-wrap gap-1.5"
                  >
                    {PRESET_INTERESTS.map((tag) => {
                      const isSelected = selectedInterests.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleInterest(tag)}
                          className={`min-h-11 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                            isSelected
                              ? 'bg-saffron/20 border-saffron text-brand'
                              : 'bg-raised border-line text-ink/70 hover:border-ink/25'
                          }`}
                        >
                          {interestLabel(tag, lang)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-between mt-6">
                  <button
                    type="button"
                    disabled={!selectedInterests.length || !city}
                    onClick={goNext}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink shadow-md shadow-ink/10 transition disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                    {nextLabel}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Profile Picture */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink/75">
                    <Users className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    {t.pickAvatar}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <NextImage
                    src={avatarUrl || PLACEHOLDER_AVATAR}
                    alt=""
                    width={80}
                    height={80}
                    sizes="80px"
                    className="h-20 w-20 rounded-xl border border-line object-cover"
                  />
                  <p className="max-w-xs text-[11px] leading-5 text-ink/70">{skipPhotoLabel}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {AVATAR_PRESETS.map((url, index) => {
                    const selected = avatarUrl === url;
                    return (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setAvatarUrl(url)}
                        aria-label={`${t.pickAvatar} ${index + 1}`}
                        aria-pressed={selected}
                        className={`overflow-hidden rounded-xl border-2 transition ${
                          selected ? 'border-brand' : 'border-transparent hover:border-ink/20'
                        }`}
                      >
                        <NextImage
                          src={url}
                          alt=""
                          width={56}
                          height={56}
                          sizes="56px"
                          className="h-14 w-14 object-cover"
                        />
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    aria-pressed={!avatarUrl}
                    className={`h-14 rounded-xl border-2 px-3 text-[11px] font-semibold transition ${
                      !avatarUrl
                        ? 'border-brand bg-brand-wash text-brand-deep'
                        : 'border-line text-ink/70 hover:border-ink/20'
                    }`}
                  >
                    {lang === 'fa'
                      ? 'بدون عکس'
                      : lang === 'sv'
                        ? 'Inget foto'
                        : 'No photo'}
                  </button>
                </div>

                <div className="flex justify-between mt-6">
                  <button
                    type="button"
                    onClick={goBack}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-raised py-3 text-xs font-bold text-ink/75 transition hover:bg-raised"
                  >
                    {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />} {backLabel}
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink shadow-md shadow-ink/10 transition"
                  >
                    {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}{' '}
                    {nextLabel}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: About Me */}
            {step === 3 && (
              <form onSubmit={handleFinish} className="space-y-4">
                <div>
                  <label
                    htmlFor="onboarding-bio"
                    className="block text-xs font-medium text-ink/75 mb-1.5"
                  >
                    {t.aboutYou}
                  </label>
                  <textarea
                    id="onboarding-bio"
                    rows={4}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder={t.aboutYouPlaceholder}
                    className="w-full px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink placeholder-ink/65 focus:border-saffron outline-none resize-none"
                  />
                </div>

                <div className="flex justify-between mt-6">
                  <button
                    type="button"
                    onClick={goBack}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-raised py-3 text-xs font-bold text-ink/75 transition hover:bg-raised"
                  >
                    {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />} {backLabel}
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 rounded-xl btn-primary text-ink text-xs font-bold shadow-md shadow-ink/10 transition disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    {t.finishOnboarding}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
