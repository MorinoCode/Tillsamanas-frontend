'use client';

import React from 'react';
import Image from 'next/image';
import { CheckCircle, Coffee, MapPin, Ticket, Users, WifiOff } from 'lucide-react';
import { RefreshButton } from '@/components/app/RefreshButton';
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
          <MapPin className="h-8 w-8 text-saffron-ink/50" />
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
          <WifiOff className="h-8 w-8 text-berry/70" />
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
          <Users className="h-8 w-8 text-ink/25" />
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
          {users.map((user) => {
            const distance = formatDistance(user.distanceKm, lang);
            return (
            <div
              key={user.id}
              data-testid="nearby-card"
              className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition duration-200 hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-md"
            >
              {/* Media */}
              <button
                type="button"
                onClick={() => onOpenUser(user)}
                className="relative block h-52 w-full overflow-hidden bg-ink/10 text-start"
              >
                <Image
                  src={user.avatarUrl || '/assets/images/avatar-placeholder.png'}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />

                <div className="absolute inset-x-3.5 top-3 flex items-start justify-between gap-2">
                  {user.isVerified && (
                    <span className="flex items-center gap-1 rounded-[5px] border border-paper/25 bg-ink/45 px-1.5 py-1 text-[9px] font-bold uppercase tracking-stamp text-paper backdrop-blur">
                      <CheckCircle className="h-3 w-3 fill-lapis text-lapis" />
                      {t.verified}
                    </span>
                  )}
                </div>

                <div className="absolute inset-x-3.5 bottom-3">
                  <h3 className="text-lg font-extrabold text-paper">
                    {user.name}
                    {user.age ? `, ${user.age}` : ''}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-paper/75">
                    <MapPin className="h-3 w-3" />
                    <span>{formatLocation(undefined, user.city, lang)}</span>
                  </p>
                </div>
              </button>

              {/* Body */}
              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="stamp border-brand/30 text-brand-deep">
                      {distance?.value ?? t.nearby}
                    </span>
                    <span className="text-[10px] font-semibold text-ink/70">
                      {distance?.suffix ?? formatLocation(undefined, user.city, lang)}
                    </span>
                  </div>

                  <p className="mb-3 line-clamp-2 text-xs leading-6 text-ink/70">{user.bio}</p>

                  <div className="mb-4 flex flex-wrap gap-1">
                    {(Array.isArray(user.interests) ? user.interests : []).slice(0, 3).map((item, idx) => (
                      <span
                        key={idx}
                        className="rounded-[4px] border border-line bg-raised px-1.5 py-0.5 text-[10px] text-ink/70"
                      >
                        {interestLabel(item, lang)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 border-t border-line pt-3">
                  <button
                    type="button"
                    onClick={() => onInviteToEvent(user)}
                    className="btn-ghost min-h-11 flex-1 px-2 py-2 text-[11px]"
                  >
                    <Ticket className="h-3.5 w-3.5 text-brand" />
                    <span>{t.inviteToEvent}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSuggestPlan(user)}
                    className="btn-primary min-h-11 flex-1 px-2 py-2 text-[11px]"
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    <span>{t.suggestPlan}</span>
                  </button>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
