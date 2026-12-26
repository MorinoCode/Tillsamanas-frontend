'use client';

import React from 'react';
import { MapPin, Users, WifiOff } from '@/components/icons';
import { RefreshButton } from '@/components/app/RefreshButton';
import { ProfileHoverCard } from '@/components/ui/profile-hover-card';
import { User } from '@/lib/types';
import { DICTIONARY, Language, interestLabel } from '@/lib/i18n';
import { formatDistance, formatLocation } from '@/lib/location';

interface NearbyTabProps {
  users: User[];
  onOpenUser: (user: User) => void;
  onInviteToEvent: (user: User) => void;
  onSuggestPlan: (user: User) => void;
  locationUnknown?: boolean;
  loadError?: boolean;
  onRefresh?: () => Promise<void> | void;
  lang: Language;
}

export const NearbyTab: React.FC<NearbyTabProps> = ({
  users,
  onOpenUser,
  onInviteToEvent,
  onSuggestPlan,
  locationUnknown = false,
  loadError = false,
  onRefresh,
  lang,
}) => {
  const t = DICTIONARY[lang];

  return (
    <div className="pb-16">
      <h2 className="sr-only">
        {lang === 'fa'
          ? 'نتایج افراد نزدیک'
          : lang === 'sv'
            ? 'Resultat för personer i närheten'
            : 'Nearby people results'}
      </h2>

      {locationUnknown ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-saffron/40 bg-saffron-wash/60 px-6 py-14 text-center">
          <MapPin className="h-8 w-8 opacity-70" />
          <p className="text-xs font-semibold text-ink/75">
            {lang === 'fa'
              ? 'شهر شما هنوز مشخص نیست. برای دیدن افراد نزدیک، شهر خود را در پروفایل انتخاب کنید.'
              : lang === 'sv'
                ? 'Din stad är inte angiven. Välj din stad i profilen för att se personer i närheten.'
                : 'Your city is not set yet. Choose it in your profile to see people nearby.'}
          </p>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-berry/35 bg-berry/5 px-6 py-14 text-center"
        >
          <WifiOff className="h-8 w-8" />
          <p className="text-xs font-semibold text-ink/75">
            {lang === 'fa'
              ? 'فهرست افراد نزدیک بارگذاری نشد. دوباره تلاش کنید.'
              : lang === 'sv'
                ? 'Kunde inte läsa in personer i närheten. Försök igen.'
                : 'Could not load people nearby. Please try again.'}
          </p>
          {onRefresh && <RefreshButton onRefresh={onRefresh} lang={lang} kind="retry" />}
        </div>
      ) : users.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-surface/60 px-6 py-14 text-center">
          <Users className="h-8 w-8 opacity-60" />
          <p className="text-xs font-semibold text-ink/70">
            {lang === 'fa'
              ? 'کسی در اطراف شما پیدا نشد.'
              : lang === 'sv'
                ? 'Ingen i närheten just nu.'
                : 'Nobody nearby right now.'}
          </p>
          {onRefresh && <RefreshButton onRefresh={onRefresh} lang={lang} />}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {users.map((user, index) => {
            const distance = formatDistance(user.distanceKm, lang);
            const distanceText = distance
              ? [distance.value, distance.suffix].filter(Boolean).join(' ')
              : t.nearby;
            const openLabel =
              lang === 'fa'
                ? `مشاهده پروفایل ${user.name}`
                : lang === 'sv'
                  ? `Visa profilen för ${user.name}`
                  : `View ${user.name}'s profile`;
            return (
              <div key={user.id} data-testid="nearby-card">
                <ProfileHoverCard
                  name={user.name}
                  age={user.age}
                  description={user.bio}
                  image={user.avatarUrl}
                  isVerified={user.isVerified}
                  verifiedLabel={t.verified}
                  priority={index < 3}
                  location={formatLocation(undefined, user.city, lang)}
                  distance={distanceText}
                  interests={(Array.isArray(user.interests) ? user.interests : []).map(
                    (item) => interestLabel(item, lang)
                  )}
                  openLabel={openLabel}
                  onOpen={() => onOpenUser(user)}
                  inviteLabel={t.inviteToEvent}
                  onInvite={() => onInviteToEvent(user)}
                  planLabel={t.suggestPlan}
                  onPlan={() => onSuggestPlan(user)}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
