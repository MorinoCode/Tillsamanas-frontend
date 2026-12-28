'use client';

import React, { useState } from 'react';
import NextImage from 'next/image';
import { DICTIONARY, Language, interestLabel } from '@/lib/i18n';
import { Users, ArrowLeft, ArrowRight, CheckCircle, RefreshCw, LogOut } from '@/components/icons';
import { BrandMark } from '@/components/ui/BrandMark';
import { ImageUploadField } from '@/components/app/ImageUploadField';
import { SWEDISH_CITIES } from '@/lib/cities';
import { AVATAR_PRESETS, PLACEHOLDER_AVATAR } from '@/lib/avatars';
import { avatarImage } from '@/lib/images';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';
import { localizedHref } from '@/lib/routes';
import type { User } from '@/lib/types';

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

export interface OnboardingCompletionPayload {
  name?: string;
  age?: number;
  city: string;
  interests: string[];
  bio: string;
  avatarUrl: string;
  weeklyDigest?: boolean;
  acceptGuidelines?: boolean;
}

interface OnboardingStepsProps {
  lang: Language;
  /** Signed-in member, whose known details are prefilled. */
  user?: User;
  onComplete: (data: OnboardingCompletionPayload) => Promise<void> | void;
  onSignOut?: () => Promise<boolean> | void;
}

export const OnboardingSteps: React.FC<OnboardingStepsProps> = ({
  lang,
  user,
  onComplete,
  onSignOut,
}) => {
  const t = DICTIONARY[lang];
  const backLabel = lang === 'fa' ? 'بازگشت' : lang === 'sv' ? 'Tillbaka' : 'Back';
  const nextLabel = lang === 'fa' ? 'ادامه' : lang === 'sv' ? 'Nästa' : 'Next';
  const digestLabel =
    lang === 'fa'
      ? 'هفته‌ای یک بار ایونت‌های شهرم را ایمیل کن'
      : lang === 'sv'
        ? 'Mejla mig evenemang i min stad en gång i veckan'
        : 'Email me events in my city once a week';
  const skipPhotoLabel =
    lang === 'fa'
      ? 'می‌توانید بدون عکس ادامه دهید؛ به‌جای آن یک تصویر پیش‌فرض نمایش داده می‌شود.'
      : lang === 'sv'
        ? 'Du kan fortsätta utan foto; då visas en neutral platshållare.'
        : 'You can continue without a photo; a neutral placeholder is shown instead.';

  // No sign-up path (email, Google, Apple) settles name and age; every account
  // gives them here. A name the provider shared is prefilled to be confirmed.
  const asksIdentity = Boolean(user);
  const needsInitialGuidelines = Boolean(user && !user.guidelinesVersion);

  const initialAvatar =
    user?.avatarUrl && user.avatarUrl !== PLACEHOLDER_AVATAR ? user.avatarUrl : '';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(user?.name?.trim() || '');
  const [age, setAge] = useState(typeof user?.age === 'number' ? String(user.age) : '');
  const [ageTouched, setAgeTouched] = useState(false);
  const [city, setCity] = useState(user?.city?.trim() || '');
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    Array.isArray(user?.interests) ? user.interests.filter(Boolean) : []
  );
  const [acceptedGuidelines, setAcceptedGuidelines] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string>(initialAvatar);
  const [bio, setBio] = useState(user?.bio || '');
  const [weeklyDigest, setWeeklyDigest] = useState(user?.weeklyDigest === true);
  const [isLoading, setIsLoading] = useState(false);

  const parsedAge = Number(age);
  const isNameValid = !asksIdentity || (name.trim().length >= 2 && name.trim().length <= 80);
  const isAgeValid =
    !asksIdentity || (Number.isInteger(parsedAge) && parsedAge >= 16 && parsedAge <= 99);
  const showAgeError = ageTouched && age !== '' && !isAgeValid;
  const isGuidelinesValid = !needsInitialGuidelines || acceptedGuidelines;
  const canProceedStep1 = Boolean(
    isNameValid && isAgeValid && city && selectedInterests.length > 0 && isGuidelinesValid
  );

  const toggleInterest = (tag: string) => {
    setSelectedInterests((prev) =>
      prev.includes(tag) ? prev.filter((i) => i !== tag) : [...prev, tag]
    );
  };

  // The UI offers Next only on steps 1-2 and Back only on steps 2-3, so the
  // final `else` needs no additional step check.
  const goNext = () => {
    if (step === 1) {
      if (!canProceedStep1) return;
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
    if (!canProceedStep1) {
      setStep(1);
      return;
    }
    setIsLoading(true);
    try {
      await onComplete({
        ...(asksIdentity ? { name: name.trim(), age: parsedAge } : {}),
        city,
        interests: selectedInterests,
        bio,
        avatarUrl,
        weeklyDigest,
        ...(needsInitialGuidelines && acceptedGuidelines ? { acceptGuidelines: true } : {}),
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
            <RefreshCw className="me-1.5 h-4 w-4 animate-spin" />
            {t.finishOnboarding}
          </div>
        )}

        {!isLoading && (
          <>
            {/* STEP 1: Name + Age + City + Interests */}
            {step === 1 && (
              <div className="space-y-5">
                {asksIdentity && (
                  <div>
                    <div className="grid grid-cols-[1fr_5.5rem] gap-3">
                      <div>
                        <label
                          htmlFor="onboarding-name"
                          className="block text-xs font-medium text-ink/75 mb-1.5"
                        >
                          {t.fullName}
                        </label>
                        <input
                          id="onboarding-name"
                          type="text"
                          autoComplete="name"
                          required
                          minLength={2}
                          maxLength={80}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={
                            lang === 'fa'
                              ? 'مثال: نیلوفر رضایی'
                              : lang === 'sv'
                                ? 't.ex. Niloufar Rezaei'
                                : 'e.g. Niloufar Rezaei'
                          }
                          className="w-full px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink placeholder-ink/60 focus:border-saffron outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="onboarding-age"
                          className="block text-xs font-medium text-ink/75 mb-1.5"
                        >
                          {lang === 'fa' ? 'سن' : lang === 'sv' ? 'Ålder' : 'Age'}
                        </label>
                        <input
                          id="onboarding-age"
                          type="number"
                          inputMode="numeric"
                          required
                          min={16}
                          max={99}
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          onBlur={() => setAgeTouched(true)}
                          aria-invalid={showAgeError}
                          aria-describedby={showAgeError ? 'onboarding-age-error' : undefined}
                          placeholder="16-99"
                          className="w-full px-3 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink placeholder-ink/60 focus:border-saffron outline-none"
                        />
                      </div>
                    </div>
                    {showAgeError && (
                      <p id="onboarding-age-error" role="alert" className="mt-1.5 text-xs text-berry">
                        {lang === 'fa'
                          ? 'سن باید بین ۱۶ تا ۹۹ سال باشد.'
                          : lang === 'sv'
                            ? 'Åldern måste vara mellan 16 och 99.'
                            : 'Age must be between 16 and 99.'}
                      </p>
                    )}
                  </div>
                )}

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
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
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
                          aria-pressed={isSelected}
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

                {needsInitialGuidelines && (
                  <label className="flex items-start gap-2 rounded-xl border border-line bg-raised p-3 text-[11px] leading-5 text-ink/75">
                    <input
                      type="checkbox"
                      checked={acceptedGuidelines}
                      onChange={(e) => setAcceptedGuidelines(e.target.checked)}
                      className="mt-1 h-4 w-4 shrink-0 accent-brand"
                      required
                    />
                    <span>
                      {lang === 'fa' ? (
                        <>
                          <a
                            href={localizedHref(lang, '/guidelines')}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-brand hover:underline"
                          >
                            قواعد جامعه
                          </a>{' '}
                          (نسخه {COMMUNITY_GUIDELINES_VERSION}) را خوانده‌ام و می‌پذیرم.
                        </>
                      ) : lang === 'sv' ? (
                        <>
                          Jag har läst och godkänner{' '}
                          <a
                            href={localizedHref(lang, '/guidelines')}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-brand hover:underline"
                          >
                            gemenskapsreglerna
                          </a>{' '}
                          (version {COMMUNITY_GUIDELINES_VERSION}).
                        </>
                      ) : (
                        <>
                          I have read and accept the{' '}
                          <a
                            href={localizedHref(lang, '/guidelines')}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-brand hover:underline"
                          >
                            community guidelines
                          </a>{' '}
                          (version {COMMUNITY_GUIDELINES_VERSION}).
                        </>
                      )}
                    </span>
                  </label>
                )}

                <div className="flex justify-between mt-6">
                  <button
                    type="button"
                    disabled={!canProceedStep1}
                    onClick={goNext}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink shadow-md shadow-ink/10 transition disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ArrowRight className="w-4 h-4" />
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
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.pickAvatar}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <NextImage
                    {...avatarImage(avatarUrl || PLACEHOLDER_AVATAR)}
                    alt=""
                    width={80}
                    height={80}
                    sizes="80px"
                    className="h-20 w-20 rounded-xl border border-line object-cover"
                  />
                  <div className="space-y-2">
                    <p className="max-w-xs text-[11px] leading-5 text-ink/70">{skipPhotoLabel}</p>
                    <ImageUploadField
                      kind="avatar"
                      lang={lang}
                      currentUrl={avatarUrl || PLACEHOLDER_AVATAR}
                      onUploaded={setAvatarUrl}
                      compact
                    />
                  </div>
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

                <div className="mt-6 flex justify-between gap-3">
                  <button
                    type="button"
                    onClick={goBack}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-raised py-3 text-xs font-bold text-ink/75 transition hover:bg-raised"
                  >
                    <ArrowLeft className="w-4 h-4" /> {backLabel}
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink shadow-md shadow-ink/10 transition"
                  >
                    <ArrowRight className="w-4 h-4" />{' '}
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
                    maxLength={1000}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder={t.aboutYouPlaceholder}
                    className="w-full px-3.5 py-2.5 bg-raised border border-line rounded-xl text-sm text-ink placeholder-ink/65 focus:border-saffron outline-none resize-none"
                  />
                </div>

                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-xs text-ink/75">
                  <input
                    type="checkbox"
                    checked={weeklyDigest}
                    onChange={(e) => setWeeklyDigest(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-brand"
                  />
                  {digestLabel}
                </label>

                <div className="mt-6 flex justify-between gap-3">
                  <button
                    type="button"
                    onClick={goBack}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-raised py-3 text-xs font-bold text-ink/75 transition hover:bg-raised"
                  >
                    <ArrowLeft className="w-4 h-4" /> {backLabel}
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl btn-primary py-3 text-xs font-bold text-ink shadow-md shadow-ink/10 transition disabled:opacity-50"
                  >
                    <CheckCircle className="w-4 h-4" />
                    {t.finishOnboarding}
                  </button>
                </div>
              </form>
            )}

            {onSignOut && (
              <div className="mt-6 border-t border-line pt-4 text-center">
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex min-h-11 items-center gap-1.5 px-3 text-xs font-semibold text-ink/65 transition hover:text-berry"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.logout}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
