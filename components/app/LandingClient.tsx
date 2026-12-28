'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Hero } from '@/components/Hero';
import { Footer } from '@/components/Footer';
import { FeaturedEvents } from '@/components/app/FeaturedEvents';
import { HomeMembers } from '@/components/app/HomeMembers';
import { LandingAbout } from '@/components/app/LandingAbout';
import { LandingCategories } from '@/components/app/LandingCategories';
import { LandingCities } from '@/components/app/LandingCities';
import { LandingFaq } from '@/components/app/LandingFaq';
import { LandingHosting } from '@/components/app/LandingHosting';
import { LandingHow } from '@/components/app/LandingHow';
import { LandingSafety } from '@/components/app/LandingSafety';
import { LandingSectionHeader } from '@/components/app/LandingSectionHeader';
import { useApp } from '@/context/AppContext';
import type { HomeCard, HomeMember } from '@/lib/types';
import { authHref, localizedHref } from '@/lib/routes';
import { LANDING_SECTIONS } from '@/lib/landingContent';
import { Calendar, Users } from '@/components/icons';

/** The two prefixed landings share one implementation; only the copy differs. */
export type LandingLanguage = 'en' | 'sv';

interface LandingCopy {
  eventsTitle: string;
  eventsLink: string;
  eventsLinkTail: string;
  eventsEmpty: string;
  membersTitle: string;
  membersLink: string;
  membersLinkTail: string;
  membersEmpty: string;
  register: string;
}

const COPY: Record<LandingLanguage, LandingCopy> = {
  en: {
    eventsTitle: 'Featured gatherings in Sweden',
    eventsLink: 'View all',
    eventsLinkTail: 'events',
    eventsEmpty: 'No upcoming public events are listed right now. Check the full calendar or host the next gathering.',
    membersTitle: 'Meet Iranians in Sweden near you',
    membersLink: 'Explore',
    membersLinkTail: 'nearby',
    membersEmpty: 'Member profiles are visible to signed-in members only. Sign in to see people nearby.',
    register: 'Create account',
  },
  sv: {
    eventsTitle: 'Populära sammankomster i Sverige',
    eventsLink: 'Visa alla',
    eventsLinkTail: 'evenemang',
    eventsEmpty: 'Inga kommande publika evenemang visas just nu. Öppna kalendern eller skapa nästa träff.',
    membersTitle: 'Träffa iranier i Sverige nära dig',
    membersLink: 'Utforska',
    membersLinkTail: 'radar',
    membersEmpty: 'Medlemsprofiler visas bara för inloggade medlemmar. Logga in för att se personer i närheten.',
    register: 'Skapa konto',
  },
};

interface LandingClientProps {
  lang: LandingLanguage;
  cards: HomeCard[];
  members: HomeMember[];
}

export function LandingClient({ lang, cards, members }: LandingClientProps) {
  const router = useRouter();
  const copy = COPY[lang];
  const sections = LANDING_SECTIONS[lang];
  const {
    isAuthenticated,
    isAuthLoading,
  } = useApp();

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      router.replace(localizedHref(lang, '/events'));
    }
  }, [isAuthenticated, isAuthLoading, lang, router]);

  // Keep the prerendered hero/events in the HTML; only a signed-in visitor is
  // held back while the redirect runs.
  if (isAuthenticated) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col font-sans">
      <div className="flex-1">
        <Hero lang={lang} />

        <section className="py-10 sm:py-16">
          <div className="mx-auto max-w-7xl px-5 sm:px-6">
            <LandingSectionHeader
              title={copy.eventsTitle}
              href={localizedHref(lang, '/events')}
              linkLabel={copy.eventsLink}
              linkTail={copy.eventsLinkTail}
            />

            {cards.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-surface px-6 py-12 text-center">
                <Calendar className="h-8 w-8 text-ink/25" aria-hidden="true" />
                <p className="max-w-sm text-xs leading-6 text-ink/70">{copy.eventsEmpty}</p>
                <Link href={localizedHref(lang, '/events')} className="btn-primary px-4 py-2 text-xs">
                  {copy.eventsLink} {copy.eventsLinkTail}
                </Link>
              </div>
            )}
          </div>
          {cards.length > 0 && <FeaturedEvents cards={cards} lang={lang} />}
        </section>

        <section className="border-y border-line bg-surface py-10 sm:py-16">
          <div className="mx-auto max-w-7xl px-5 sm:px-6">
            <LandingSectionHeader
              title={copy.membersTitle}
              href={localizedHref(lang, '/nearby')}
              linkLabel={copy.membersLink}
              linkTail={copy.membersLinkTail}
            />

            {/* Discovery is members-only: these cards are written in the admin
                panel, and no real profile ever reaches the guest landing. */}
            {members.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-paper px-6 py-12 text-center">
                <Users className="h-8 w-8 text-ink/25" aria-hidden="true" />
                <p className="max-w-sm text-xs leading-6 text-ink/70">{copy.membersEmpty}</p>
                <Link href={authHref(lang, 'register')} className="btn-primary px-4 py-2 text-xs">
                  {copy.register}
                </Link>
              </div>
            )}
          </div>
          {members.length > 0 && <HomeMembers members={members} lang={lang} />}
        </section>

        {/* About — the navbar links to /#about in every language, so the
            prefixed landings carry the same anchor and long-form copy. */}
        <LandingAbout
          lang={lang}
          titleLead={sections.about.titleLead}
          titleAccent={sections.about.titleAccent}
          imageAlt={sections.about.imageAlt}
          paragraphs={sections.about.paragraphs}
        />

        {/* How it works */}
        <LandingHow lang={lang} copy={sections.how} />

        {/* Categories */}
        <LandingCategories lang={lang} copy={sections.categories} />

        {/* Cities */}
        <LandingCities lang={lang} copy={sections.cities} />

        {/* Safety */}
        <LandingSafety lang={lang} copy={sections.safety} />

        {/* Hosting */}
        <LandingHosting lang={lang} copy={sections.hosting} />

        {/* FAQ */}
        <LandingFaq copy={sections.faq} />
      </div>
      <Footer lang={lang} />
    </div>
  );
}