'use client';

import type { Dispatch, SetStateAction } from 'react';
import type { User } from '@/lib/types';
import type { DICTIONARY, Language } from '@/lib/i18n';
import { api } from '@/lib/api';

interface UseProfileActionsOptions {
  currentUser: User;
  setCurrentUser: Dispatch<SetStateAction<User>>;
  lang: Language;
  t: (typeof DICTIONARY)['fa'];
  addToast: (message: string, type?: 'success' | 'error') => void;
  toastText: (fa: string, sv: string, en: string) => string;
  refreshNearby: () => Promise<void>;
  completeOnboarding: () => void;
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
}: UseProfileActionsOptions) {
  const handleUpdateProfile = async (partial: Partial<User>) => {
    const previous = currentUser;
    setCurrentUser((current) => ({ ...current, ...partial }));

    const result = await api.updateProfile(partial);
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
    if (result.user) setCurrentUser(result.user);
    if (partial.city !== undefined) void refreshNearby();
    addToast(t.toastProfile || 'پروفایل با موفقیت ذخیره شد.');
  };

  const handleTogglePrivateMode = async (enabled: boolean) => {
    setCurrentUser((current) => ({ ...current, isPrivateMode: enabled }));
    const result = await api.updateProfile({ isPrivateMode: enabled });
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
    setCurrentUser((current) => ({ ...current, isHosting: enabled }));
    const result = await api.updateProfile({ isHosting: enabled });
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
    city: string;
    interests: string[];
    bio: string;
    avatarUrl: string;
  }) => {
    const result = await api.updateProfile({
      city: data.city,
      interests: data.interests,
      bio: data.bio,
      // An empty value means "keep the local placeholder"; the API rejects ''.
      ...(data.avatarUrl ? { avatarUrl: data.avatarUrl } : {}),
    });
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
    setCurrentUser((current) => ({
      ...current,
      city: data.city,
      interests: data.interests,
      bio: data.bio,
      ...(data.avatarUrl ? { avatarUrl: data.avatarUrl } : {}),
    }));
    completeOnboarding();
    // The account had no coordinates a moment ago, so the nearby answer cached
    // at login is still the empty "city unknown" one. Refresh it before the
    // member can open the radar.
    await refreshNearby();
  };

  return {
    handleUpdateProfile,
    handleTogglePrivateMode,
    handleToggleHosting,
    handleOnboardingComplete,
  };
}
