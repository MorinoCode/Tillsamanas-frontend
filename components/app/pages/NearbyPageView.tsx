'use client';

import React, { useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { EventsBrowseStrip } from '@/components/app/EventsBrowseStrip';
import { GuestMembers } from '@/components/app/GuestMembers';
import { MembersNotice } from '@/components/app/MemberGrid';
import { LOADING, NearbyTab } from '@/components/app/NearbyTab';
import { LANDING_BODY, LANDING_TITLE } from '@/components/app/landingStyles';
import { Footer } from '@/components/Footer';
import type { Language } from '@/lib/i18n';

const COPY: Record<
  Language,
  { titleLead: string; titleAccent: string; intro: string; guestIntro: string; results: string }
> = {
  fa: {
    titleLead: 'ایرانی‌های ',
    titleAccent: 'نزدیک شما',
    intro:
      'ایرانی‌های ساکن سوئد را تا ۵۰ کیلومتری شهر خودتان پیدا کنید و به یک ایونت یا فیکا دعوتشان کنید.',
    guestIntro:
      'با چند نفر از ایرانی‌های ساکن سوئد آشنا شوید. وارد شوید تا ببینید چه کسانی نزدیک شهر شما هستند و به یک ایونت یا فیکا دعوتشان کنید.',
    results: 'نتایج افراد نزدیک',
  },
  sv: {
    titleLead: 'Iranier ',
    titleAccent: 'nära dig',
    intro:
      'Hitta iranier i Sverige inom 50 km från din stad och bjud in dem till ett evenemang eller en fika.',
    guestIntro:
      'Möt några av iranierna i Sverige. Logga in för att se vilka som bor nära din stad och bjud in dem till ett evenemang eller en fika.',
    results: 'Resultat för personer i närheten',
  },
  en: {
    titleLead: 'Iranians ',
    titleAccent: 'near you',
    intro: 'Find Iranians in Sweden within 50 km of your city and invite them to an event or a fika.',
    guestIntro:
      'Meet some of the Iranians living in Sweden. Sign in to see who lives near your city and invite them to an event or a fika.',
    results: 'Nearby people results',
  },
};

export function NearbyPageView() {
  const {
    isAuthenticated,
    isAuthLoading,
    nearbyUsers,
    locationUnknown,
    nearbyError,
    nearbyLoading,
    nearbyLoadingMore,
    nearbyHasMore,
    nearbyFilters,
    openAuthModal,
    openUserProfile,
    openInviteToEvent,
    refreshNearby,
    ensureNearbyLoaded,
    loadMoreNearby,
    setNearbyFilters,
    lang,
  } = useApp();
  const copy = COPY[lang];

  useEffect(() => {
    if (isAuthenticated && !isAuthLoading) {
      void ensureNearbyLoaded();
    }
  }, [isAuthenticated, isAuthLoading, ensureNearbyLoaded]);

  return (
    <>
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-6 sm:px-6 sm:pb-16 sm:pt-12">
        <header className="mb-5 sm:mb-9">
          <h1 className={`text-ink ${LANDING_TITLE}`}>
            {copy.titleLead}
            <span className="text-brand">{copy.titleAccent}</span>
          </h1>
          <p className={`mt-3 max-w-4xl text-pretty text-ink/80 sm:mt-5 lg:text-lg lg:leading-9 ${LANDING_BODY}`}>
            {isAuthenticated ? copy.intro : copy.guestIntro}
          </p>
        </header>

        <h2 className="sr-only">{copy.results}</h2>
        {isAuthLoading ? (
          <MembersNotice text={LOADING[lang]} lang={lang} />
        ) : isAuthenticated ? (
          <NearbyTab
            users={nearbyUsers}
            onOpenUser={openUserProfile}
            onInviteToEvent={openInviteToEvent}
            locationUnknown={locationUnknown}
            loadError={nearbyError}
            loading={nearbyLoading}
            loadingMore={nearbyLoadingMore}
            hasMore={nearbyHasMore}
            filters={nearbyFilters}
            onFiltersChange={setNearbyFilters}
            onLoadMore={loadMoreNearby}
            onRefresh={refreshNearby}
            lang={lang}
          />
        ) : (
          <GuestMembers onSignIn={() => openAuthModal('login')} lang={lang} />
        )}
      </div>

      <EventsBrowseStrip lang={lang} />
      <Footer lang={lang} />
    </>
  );
}
