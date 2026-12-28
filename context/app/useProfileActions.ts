'use client';

import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { User } from '@/lib/types';
import type { DICTIONARY, Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';
import { needsProfileCompletion } from '@/lib/profileCompleteness';

interface UseProfileActionsOptions {
  currentUser: User;
  setCurrentUser: Dispatch<SetStateAction<User>>;
  lang: Language;
  t: (typeof DICTIONARY)['fa'];
  addToast: (message: string, type?: 'success' | 'error') => void;
  toastText: (fa: string, sv: string, en: string) => string;
  refreshNearby: () => Promise<void>;
  completeOnboarding: () => void;
  startOnboarding: () => void;
  loadMemberData: () => Promise<void>;
  sessionEpochRef: MutableRefObject<number>;
}

export function useProfileActions({
  currentUser,
  setCurrentUser,
  lang,
  t,
  addToast,
  toastText,
  refreshNearby,
  completeOnboarding,
  startOnboarding,
  loadMemberData,
  sessionEpochRef,
}: UseProfileActionsOptions) {
  const handleUpdateProfile = async (
    partial: Partial<User> & { onboardingCompleted?: boolean }
  ) => {
    const previous = currentUser;
    const epoch = sessionEpochRef.current;
    setCurrentUser((current) => ({ ...current, ...partial }));

    const result = await api.updateProfile(partial);
    if (epoch !== sessionEpochRef.current) return;
    if (!result.success) {
      setCurrentUser(previous);
      addToast(
        lang === 'fa'
          ? 'ذخیره پروفایل ناموفق بود.'
          : lang === 'sv'
            ? 'Det gick inte att spara profilen.'
            : 'Could not save your profile.',
        'error'
      );
      return;
    }
    if (result.user) {
      setCurrentUser(result.user);
      // Clearing a required field locks member routes until it is filled again.
      if (needsProfileCompletion(result.user)) startOnboarding();
    }
    if (partial.city !== undefined) void refreshNearby();
    addToast(t.toastProfile || 'پروفایل با موفقیت ذخیره شد.');
  };

  const handleTogglePrivateMode = async (enabled: boolean) => {
    const epoch = sessionEpochRef.current;
    setCurrentUser((current) => ({ ...current, isPrivateMode: enabled }));
    const result = await api.updateProfile({ isPrivateMode: enabled });
    if (epoch !== sessionEpochRef.current) return;
    if (!result.success) {
      setCurrentUser((current) => ({ ...current, isPrivateMode: !enabled }));
      addToast(
        toastText(
          'تغییر حالت خصوصی ناموفق بود.',
          'Det gick inte att ändra privat läge.',
          'Could not update private mode.'
        ),
        'error'
      );
      return;
    }
    addToast(
      enabled
        ? toastText('حالت خصوصی فعال شد.', 'Privat läge aktiverat.', 'Private mode is on.')
        : toastText('پروفایل در رادار نمایان شد.', 'Din profil syns nu i radarn.', 'Your profile is visible in the radar.')
    );
  };

  const handleToggleHosting = async (enabled: boolean) => {
    const epoch = sessionEpochRef.current;
    setCurrentUser((current) => ({ ...current, isHosting: enabled }));
    const result = await api.updateProfile({ isHosting: enabled });
    if (epoch !== sessionEpochRef.current) return;
    if (!result.success) {
      setCurrentUser((current) => ({ ...current, isHosting: !enabled }));
      addToast(
        toastText(
          'تغییر حالت میزبانی ناموفق بود.',
          'Det gick inte att ändra värdläge.',
          'Could not update hosting mode.'
        ),
        'error'
      );
      return;
    }
    addToast(
      enabled
        ? toastText('حالت میزبانی فعال شد.', 'Värdläget är på.', 'Hosting mode is on.')
        : toastText('حالت میزبانی غیرفعال شد.', 'Värdläget är av.', 'Hosting mode is off.')
    );
  };

  /**
   * Onboarding lives at the provider, not on one page: registering from the
   * landing-page dialog used to skip city/interests because only RegisterView
   * rendered it. Every new account now gets the same three steps.
   */
  const handleOnboardingComplete = async (data: {
    name?: string;
    age?: number;
    city: string;
    interests: string[];
    bio: string;
    avatarUrl: string;
    weeklyDigest?: boolean;
    acceptGuidelines?: boolean;
  }) => {
    const epoch = sessionEpochRef.current;

    let acceptedUser: User | undefined;
    if (data.acceptGuidelines) {
      const accepted = await api.acceptGuidelines(COMMUNITY_GUIDELINES_VERSION);
      if (epoch !== sessionEpochRef.current) return;
      if (!accepted.success) {
        addToast(
          toastText(
            'ثبت پذیرش قواعد جامعه ناموفق بود. دوباره تلاش کنید.',
            'Kunde inte spara godkännandet av gemenskapsreglerna. Försök igen.',
            'Could not save community guidelines acceptance. Please try again.'
          ),
          'error'
        );
        return;
      }
      acceptedUser = accepted.user;
    }

    const result = await api.updateProfile({
      ...(data.name ? { name: data.name } : {}),
      ...(typeof data.age === 'number' ? { age: data.age } : {}),
      city: data.city,
      interests: data.interests,
      bio: data.bio,
      onboardingCompleted: true,
      ...(data.weeklyDigest === undefined ? {} : { weeklyDigest: data.weeklyDigest }),
      // An empty value means "keep the local placeholder"; the API rejects ''.
      ...(data.avatarUrl ? { avatarUrl: data.avatarUrl } : {}),
    });
    if (epoch !== sessionEpochRef.current) return;
    if (!result.success) {
      addToast(
        toastText(
          'ذخیرهٔ پروفایل ناموفق بود. دوباره تلاش کنید.',
          'Det gick inte att spara profilen. Försök igen.',
          'Could not save your profile. Please try again.'
        ),
        'error'
      );
      return;
    }

    const merged: User = {
      ...currentUser,
      ...(acceptedUser ?? {}),
      ...(result.user ?? {}),
      ...(data.name ? { name: data.name } : {}),
      ...(typeof data.age === 'number' ? { age: data.age } : {}),
      city: data.city,
      interests: data.interests,
      bio: data.bio,
      ...(data.avatarUrl ? { avatarUrl: data.avatarUrl } : {}),
    };
    setCurrentUser(merged);
    if (needsProfileCompletion(merged)) return;
    completeOnboarding();
    // The API held back nearby members, invites, chat and notifications until
    // this moment, so load them all now.
    await loadMemberData();
  };

  return {
    handleUpdateProfile,
    handleTogglePrivateMode,
    handleToggleHosting,
    handleOnboardingComplete,
  };
}
