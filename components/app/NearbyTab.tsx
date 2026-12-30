'use client';

import React from 'react';
import { MemberCard, MemberCards, MembersNotice } from '@/components/app/MemberGrid';
import { SWEDISH_CITIES } from '@/lib/cities';
import { User } from '@/lib/types';
import { DICTIONARY, Language } from '@/lib/i18n';
import { NEARBY_RADIUS_OPTIONS, type NearbyFilters } from '@/context/app/useNearby';

interface NearbyTabProps {
  users: User[];
  onOpenUser: (user: User) => void;
  onInviteToEvent: (user: User) => void;
  locationUnknown?: boolean;
  loadError?: boolean;
  loading?: boolean;
  loadingMore?: boolean;
  hasMore?: boolean;
  filters?: NearbyFilters;
  onFiltersChange?: (patch: Partial<NearbyFilters>) => void;
  onLoadMore?: () => Promise<void> | void;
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

const COPY: Record<
  Language,
  {
    locationUnknown: string;
    empty: string;
    noBio: string;
    radiusLabel: string;
    kmUnit: string;
    cityLabel: string;
    allCities: string;
    goingOnly: string;
    loadMore: string;
    loadingMore: string;
  }
> = {
  fa: {
    locationUnknown:
      'شهر شما هنوز مشخص نیست. برای دیدن افراد نزدیک، شهر خود را در پروفایل انتخاب کنید.',
    empty: 'کسی در اطراف شما پیدا نشد.',
    noBio: 'هنوز چیزی دربارهٔ خودش ننوشته است.',
    radiusLabel: 'شعاع جستجو',
    kmUnit: 'کیلومتر',
    cityLabel: 'شهر',
    allCities: 'همه شهرهای نزدیک',
    goingOnly: 'فعال در ایونت‌ها',
    loadMore: 'مشاهده افراد بیشتر',
    loadingMore: 'در حال بارگذاری…',
  },
  sv: {
    locationUnknown:
      'Din stad är inte angiven. Välj din stad i profilen för att se personer i närheten.',
    empty: 'Ingen i närheten just nu.',
    noBio: 'Har inte skrivit något om sig än.',
    radiusLabel: 'Sökradie',
    kmUnit: 'km',
    cityLabel: 'Stad',
    allCities: 'Alla närliggande städer',
    goingOnly: 'Deltar i event',
    loadMore: 'Visa fler personer',
    loadingMore: 'Laddar fler…',
  },
  en: {
    locationUnknown: 'Your city is not set yet. Choose it in your profile to see people nearby.',
    empty: 'Nobody nearby right now.',
    noBio: 'Has not written a bio yet.',
    radiusLabel: 'Radius',
    kmUnit: 'km',
    cityLabel: 'City',
    allCities: 'All nearby cities',
    goingOnly: 'Going to events',
    loadMore: 'Load more people',
    loadingMore: 'Loading more…',
  },
};

/** The signed-in member's own radar with radius/city/activity filters and cursor pagination. */
export const NearbyTab: React.FC<NearbyTabProps> = ({
  users,
  onOpenUser,
  onInviteToEvent,
  locationUnknown = false,
  loadError = false,
  loading = false,
  loadingMore = false,
  hasMore = false,
  filters,
  onFiltersChange,
  onLoadMore,
  onRefresh,
  lang,
}) => {
  const t = DICTIONARY[lang];
  const copy = COPY[lang];

  if (locationUnknown) return <MembersNotice text={copy.locationUnknown} lang={lang} />;

  const filterBar =
    filters && onFiltersChange ? (
      <div
        className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-ink/10 bg-white/70 p-3 backdrop-blur-sm sm:p-4"
        role="region"
        aria-label={copy.radiusLabel}
      >
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={copy.radiusLabel}>
          {NEARBY_RADIUS_OPTIONS.map((radius) => {
            const active = filters.radius === radius;
            return (
              <button
                key={radius}
                type="button"
                aria-pressed={active}
                onClick={() => onFiltersChange({ radius })}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-brand text-white shadow-sm'
                    : 'bg-ink/5 text-ink/80 hover:bg-ink/10'
                }`}
              >
                {radius} {copy.kmUnit}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-ink/80">
          <span className="sr-only">{copy.cityLabel}</span>
          <select
            aria-label={copy.cityLabel}
            value={filters.city}
            onChange={(e) => onFiltersChange({ city: e.target.value })}
            className="rounded-xl border border-ink/15 bg-white px-3 py-1.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
          >
            <option value="">{copy.allCities}</option>
            {SWEDISH_CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          aria-pressed={filters.goingOnly}
          onClick={() => onFiltersChange({ goingOnly: !filters.goingOnly })}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
            filters.goingOnly
              ? 'border-brand bg-brand/10 text-brand'
              : 'border-ink/15 bg-white text-ink/80 hover:border-ink/30'
          }`}
        >
          {copy.goingOnly}
        </button>
      </div>
    ) : null;

  if (loadError && users.length === 0) {
    return (
      <>
        {filterBar}
        <MembersNotice failed text={LOAD_FAILED[lang]} onRefresh={onRefresh} lang={lang} />
      </>
    );
  }
  if (loading && users.length === 0) {
    return (
      <>
        {filterBar}
        <MembersNotice text={LOADING[lang]} lang={lang} />
      </>
    );
  }
  if (users.length === 0) {
    return (
      <>
        {filterBar}
        <MembersNotice text={copy.empty} onRefresh={onRefresh} lang={lang} />
      </>
    );
  }

  return (
    <>
      {filterBar}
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
      {hasMore && onLoadMore && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void onLoadMore()}
            className="rounded-full border border-ink/15 bg-white px-6 py-2.5 text-sm font-semibold text-ink shadow-sm transition hover:border-brand hover:text-brand disabled:opacity-60"
          >
            {loadingMore ? copy.loadingMore : copy.loadMore}
          </button>
        </div>
      )}
    </>
  );
};
