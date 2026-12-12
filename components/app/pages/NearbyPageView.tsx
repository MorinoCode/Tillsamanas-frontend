'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { NearbyTab } from '@/components/app/NearbyTab';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Compass } from 'lucide-react';

export function NearbyPageView() {
  const {
    nearbyUsers,
    locationUnknown,
    nearbyError,
    openUserProfile,
    openInviteToEvent,
    openSuggestPlan,
    refreshNearby,
    lang,
    t,
  } = useApp();

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 border-b border-line pb-6">
          <span className="eyebrow">
            <Compass className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>
              {lang === 'fa'
                ? 'رادار موقعیت مکانی ۵۰ کیلومتری'
                : lang === 'sv'
                  ? 'Närhetsradar 50 km'
                  : '50 km proximity radar'}
            </span>
          </span>
          <h1 className="display mt-2 text-2xl text-ink sm:text-3xl">{t.nearby}</h1>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-ink/70 sm:text-sm">
            {lang === 'fa'
              ? 'افراد هم‌زبان و ایرانی‌های مقیم در نزدیکی خودتان در سوئد را پیدا کرده و به یک ایونت یا فیکا دعوت کنید.'
              : lang === 'sv'
                ? 'Hitta iranska medlemmar nära dig i Sverige och bjud in dem till ett evenemang eller en fika.'
                : 'Find Iranian community members near you in Sweden and invite them to an event or weekend fika.'}
          </p>
        </div>

        <NearbyTab
          users={nearbyUsers}
          onOpenUser={openUserProfile}
          onInviteToEvent={openInviteToEvent}
          onSuggestPlan={openSuggestPlan}
          locationUnknown={locationUnknown}
          loadError={nearbyError}
          onRefresh={refreshNearby}
          lang={lang}
        />
      </div>
    </ProtectedRoute>
  );
}
