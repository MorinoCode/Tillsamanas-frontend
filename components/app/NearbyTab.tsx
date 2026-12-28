'use client';

import React from 'react';
import { MemberCard, MemberCards, MembersNotice } from '@/components/app/MemberGrid';
import { User } from '@/lib/types';
import { DICTIONARY, Language } from '@/lib/i18n';

interface NearbyTabProps {
  users: User[];
  onOpenUser: (user: User) => void;
  onInviteToEvent: (user: User) => void;
  locationUnknown?: boolean;
  loadError?: boolean;
  onRefresh?: () => Promise<void> | void;
  lang: Language;
}

export const LOADING: Record<Language, string> = {
  fa: 'در حال بارگذاری…',
  sv: 'Laddar…',
  en: 'Loading…',
};

export const LOAD_FAILED: Record<Language, string> = {
  fa: 'فهرست افراد نزدیک بارگذاری نشد. دوباره تلاش کنید.',
  sv: 'Kunde inte läsa in personer i närheten. Försök igen.',
  en: 'Could not load people nearby. Please try again.',
};

const COPY: Record<Language, { locationUnknown: string; empty: string; noBio: string }> = {
  fa: {
    locationUnknown:
      'شهر شما هنوز مشخص نیست. برای دیدن افراد نزدیک، شهر خود را در پروفایل انتخاب کنید.',
    empty: 'کسی در اطراف شما پیدا نشد.',
    noBio: 'هنوز چیزی دربارهٔ خودش ننوشته است.',
  },
  sv: {
    locationUnknown:
      'Din stad är inte angiven. Välj din stad i profilen för att se personer i närheten.',
    empty: 'Ingen i närheten just nu.',
    noBio: 'Har inte skrivit något om sig än.',
  },
  en: {
    locationUnknown: 'Your city is not set yet. Choose it in your profile to see people nearby.',
    empty: 'Nobody nearby right now.',
    noBio: 'Has not written a bio yet.',
  },
};

/** The signed-in member's own radar. Suggesting a plan lives in the profile a card opens. */
export const NearbyTab: React.FC<NearbyTabProps> = ({
  users,
  onOpenUser,
  onInviteToEvent,
  locationUnknown = false,
  loadError = false,
  onRefresh,
  lang,
}) => {
  const t = DICTIONARY[lang];
  const copy = COPY[lang];

  if (locationUnknown) return <MembersNotice text={copy.locationUnknown} lang={lang} />;
  if (loadError) {
    return <MembersNotice failed text={LOAD_FAILED[lang]} onRefresh={onRefresh} lang={lang} />;
  }
  if (users.length === 0) {
    return <MembersNotice text={copy.empty} onRefresh={onRefresh} lang={lang} />;
  }

  return (
    <MemberCards>
      {users.map((user, index) => (
        <MemberCard
          key={user.id}
          name={user.name}
          imageUrl={user.avatarUrl}
          city={user.city}
          interests={user.interests}
          age={user.age}
          distanceKm={user.distanceKm}
          verifiedLabel={user.isVerified ? t.verified : undefined}
          synopsis={user.bio?.trim() || copy.noBio}
          actionLabel={t.inviteToEvent}
          onAction={() => onInviteToEvent(user)}
          onOpen={() => onOpenUser(user)}
          priority={index === 0}
          lang={lang}
        />
      ))}
    </MemberCards>
  );
};
