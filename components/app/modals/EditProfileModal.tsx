'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { X, Check } from '@/components/icons';
import { User } from '@/lib/types';
import { Language, interestLabel, interestValue } from '@/lib/i18n';
import { Modal } from '@/components/ui/Modal';
import { AVATAR_PRESETS } from '@/lib/avatars';
import { SWEDISH_CITIES } from '@/lib/cities';
import { avatarImage } from '@/lib/images';
import { ImageUploadField } from '@/components/app/ImageUploadField';

interface EditProfileModalProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: Partial<User>) => void;
  lang: Language;
  /** Offline/rate notice, inside the dialog so its retry stays focusable. */
  notice?: React.ReactNode;
}

const COPY: Record<
  Language,
  {
    title: string;
    close: string;
    picture: string;
    chooseAvatar: (n: number) => string;
    name: string;
    age: string;
    city: string;
    notSet: string;
    bio: string;
    bioPlaceholder: string;
    interests: string;
    interestsPlaceholder: string;
    save: string;
  }
> = {
  fa: {
    title: 'ویرایش پروفایل کاربری',
    close: 'بستن',
    picture: 'تصویر پروفایل',
    chooseAvatar: (n) => `انتخاب تصویر ${n}`,
    name: 'نام و نام‌خانوادگی',
    age: 'سن',
    city: 'شهر محل سکونت در سوئد',
    notSet: 'نامعلوم',
    bio: 'درباره من (بیوگرافی)',
    bioPlaceholder: 'درباره خودتان و رویدادهایی که دوست دارید...',
    interests: 'علاقه‌مندی‌ها (با کاما جدا کنید)',
    interestsPlaceholder: 'قهوه / فیکا، موسیقی ایرانی، شعر، طبیعت',
    save: 'ذخیره تغییرات',
  },
  sv: {
    title: 'Redigera profil',
    close: 'Stäng',
    picture: 'Profilbild',
    chooseAvatar: (n) => `Välj bild ${n}`,
    name: 'Namn',
    age: 'Ålder',
    city: 'Stad i Sverige',
    notSet: 'Ej angiven',
    bio: 'Om mig (biografi)',
    bioPlaceholder: 'Berätta om dig själv och vilka evenemang du gillar...',
    interests: 'Intressen (kommaseparerade)',
    interestsPlaceholder: 'Fika, iransk musik, poesi, natur',
    save: 'Spara ändringar',
  },
  en: {
    title: 'Edit profile',
    close: 'Close',
    picture: 'Profile Picture',
    chooseAvatar: (n) => `Choose avatar ${n}`,
    name: 'Name',
    age: 'Age',
    city: 'City in Sweden',
    notSet: 'Not set',
    bio: 'Bio',
    bioPlaceholder: 'Tell people about yourself and the events you enjoy...',
    interests: 'Interests (comma separated)',
    interestsPlaceholder: 'Coffee / Fika, Persian music, Poetry, Nature',
    save: 'Save Changes',
  },
};


export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  user,
  isOpen,
  onClose,
  onSave,
  lang,
  notice,
}) => {
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState(user.city || '');
  const [age, setAge] = useState(String(user.age ?? ''));
  const [ageError, setAgeError] = useState<string | null>(null);
  const [bio, setBio] = useState(user.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(
    user.avatarUrl || '/assets/images/avatar-placeholder.png'
  );

  const localizeInterests = (values: string[]) =>
    values.map((interest) => interestLabel(interest, lang)).join(', ');
  const initialInterests = Array.isArray(user.interests)
    ? localizeInterests(user.interests)
    : typeof user.interests === 'string'
    ? user.interests
    : '';
  const [interestsStr, setInterestsStr] = useState(initialInterests);

  // The modal stays mounted while closed, so values captured at mount would
  // still show the pre-login (or previously saved) profile on the next open.
  useEffect(() => {
    if (!isOpen) return;
    setName(user.name);
    setCity(user.city || '');
    setAge(String(user.age ?? ''));
    setAgeError(null);
    setBio(user.bio || '');
    setAvatarUrl(user.avatarUrl || '/assets/images/avatar-placeholder.png');
    setInterestsStr(
      Array.isArray(user.interests)
        ? user.interests.map((interest) => interestLabel(interest, lang)).join(', ')
        : typeof user.interests === 'string'
          ? user.interests
          : ''
    );
  }, [isOpen, user, lang]);

  if (!isOpen) return null;
  const copy = COPY[lang];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ageNumber = Number(age);
    if (!Number.isInteger(ageNumber) || ageNumber < 16 || ageNumber > 99) {
      setAgeError(
        lang === 'fa'
          ? 'سن باید بین ۱۶ تا ۹۹ سال باشد.'
          : lang === 'sv'
            ? 'Åldern måste vara mellan 16 och 99.'
            : 'Age must be between 16 and 99.'
      );
      return;
    }
    setAgeError(null);
    onSave({
      name: name.trim(),
      city: city.trim(),
      age: ageNumber,
      bio: bio.trim(),
      avatarUrl,
      // Mirror the API limits so a long tag cannot turn a normal save into a
      // generic "could not save" failure.
      interests: interestsStr
        .split(',')
        .map((s) => interestValue(s))
        .filter(Boolean)
        .slice(0, 30)
        .map((s) => s.slice(0, 50)),
    });
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      label={copy.title}
      overlayClassName="animate-fade-in"
      panelClassName="max-w-md max-h-[90vh] overflow-y-auto"
    >
        {notice}
        <div className="flex items-center justify-between p-5 border-b border-line">
          <h3 className="text-base font-bold text-ink">{copy.title}</h3>
          <button
            onClick={onClose}
            aria-label={copy.close}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/5 text-ink/75 transition hover:bg-ink/10 hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
          {/* Avatar Selector */}
          <div>
            <label className="text-xs font-semibold text-ink/75 block mb-2">
              {copy.picture}
            </label>
            <div className="mb-2.5 flex items-center gap-3">
              <Image
                {...avatarImage(avatarUrl)}
                alt=""
                width={48}
                height={48}
                sizes="48px"
                className="h-12 w-12 shrink-0 rounded-full border border-line object-cover"
              />
              <ImageUploadField
                kind="avatar"
                lang={lang}
                currentUrl={avatarUrl}
                onUploaded={setAvatarUrl}
                compact
              />
            </div>
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {AVATAR_PRESETS.map((url, idx) => {
                const selected = avatarUrl === url;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAvatarUrl(url)}
                    aria-pressed={selected}
                    aria-label={copy.chooseAvatar(idx + 1)}
                    className={`shrink-0 rounded-full border-2 transition ${
                      selected
                        ? 'border-saffron scale-105 shadow-md shadow-ink/10'
                        : 'border-line opacity-70 hover:opacity-100'
                    }`}
                  >
                    <Image
                      src={url}
                      alt=""
                      width={44}
                      height={44}
                      sizes="44px"
                      className="h-11 w-11 rounded-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Name & Age */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label htmlFor="edit-profile-name" className="text-xs font-semibold text-ink/75 block mb-1.5">
                {copy.name}
              </label>
              <input
                id="edit-profile-name"
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-xs text-ink focus:outline-none focus:border-saffron transition"
              />
            </div>
            <div>
              <label htmlFor="edit-profile-age" className="text-xs font-semibold text-ink/75 block mb-1.5">
                {copy.age}
              </label>
              <input
                id="edit-profile-age"
                type="number"
                min={16}
                max={99}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full bg-raised border border-line rounded-xl px-3 py-2.5 text-xs text-ink font-mono focus:outline-none focus:border-saffron transition"
              />
              {ageError && (
                <p role="alert" className="mt-1 text-[10px] leading-5 text-berry">
                  {ageError}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="edit-profile-city" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {copy.city}
            </label>
            <select
              id="edit-profile-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full bg-raised border border-line rounded-xl px-3 py-2.5 text-xs text-ink focus:outline-none focus:border-saffron transition"
            >
              <option value="">
                {copy.notSet}
              </option>
              {SWEDISH_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="edit-profile-bio" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {copy.bio}
            </label>
            <textarea
              id="edit-profile-bio"
              rows={3}
              maxLength={1000}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={copy.bioPlaceholder}
              className="w-full bg-raised border border-line rounded-xl px-4 py-2 text-xs text-ink focus:outline-none focus:border-saffron transition resize-none leading-relaxed"
            />
          </div>

          <div>
            <label htmlFor="edit-profile-interests" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {copy.interests}
            </label>
            <input
              id="edit-profile-interests"
              type="text"
              maxLength={300}
              value={interestsStr}
              onChange={(e) => setInterestsStr(e.target.value)}
              placeholder={copy.interestsPlaceholder}
              className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-xs text-ink focus:outline-none focus:border-saffron transition"
            />
          </div>

          <button
            type="submit"
            className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl btn-primary py-3 text-xs font-bold text-ink shadow-md shadow-ink/10 transition"
          >
            <Check className="w-4 h-4" />
            <span>{copy.save}</span>
          </button>
        </form>
    </Modal>
  );
};
