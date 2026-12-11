'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Hero } from '@/components/Hero';
import { Footer } from '@/components/Footer';
import { DemoDataBanner } from '@/components/app/DemoData';
import { EventCard } from '@/components/app/EventCard';
import { useApp } from '@/context/AppContext';
import { authHref, localizedHref } from '@/lib/routes';
import { ArrowRight, Calendar, Compass, Users } from 'lucide-react';

/** The two prefixed landings share one implementation; only the copy differs. */
export type LandingLanguage = 'en' | 'sv';

interface LandingCopy {
  eventsEyebrow: string;
  eventsTitle: string;
  eventsLink: string;
  membersEyebrow: string;
  membersTitle: string;
  membersLink: string;
  membersEmpty: string;
  register: string;
}

const COPY: Record<LandingLanguage, LandingCopy> = {
  en: {
    eventsEyebrow: 'Community calendar',
    eventsTitle: 'Featured gatherings in Sweden',
    eventsLink: 'View all events',
    membersEyebrow: 'People nearby',
    membersTitle: 'Meet Iranians in Sweden near you',
    membersLink: 'Explore nearby',
    membersEmpty: 'Member profiles are visible to signed-in members only. Sign in to see people nearby.',
    register: 'Create account',
  },
  sv: {
    eventsEyebrow: 'Community-kalender',
    eventsTitle: 'Populära sammankomster i Sverige',
    eventsLink: 'Visa alla evenemang',
    membersEyebrow: 'Personer i närheten',
    membersTitle: 'Träffa iranier i Sverige nära dig',
    membersLink: 'Utforska radar',
    membersEmpty: 'Medlemsprofiler visas bara för inloggade medlemmar. Logga in för att se personer i närheten.',
    register: 'Skapa konto',
  },
};

interface LandingClientProps {
  lang: LandingLanguage;
}

export function LandingClient({ lang }: LandingClientProps) {
  const router = useRouter();
  const copy = COPY[lang];
  const {
    events,
    handleToggleRsvp,
    openEventDetail,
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

  const previewEvents = events.slice(0, 3);
  const sectionLink =
    'inline-flex items-center gap-1.5 self-start border-b-2 border-brand pb-1 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink sm:self-end';

  return (
    <div className="flex min-h-screen flex-col font-sans">
      <div className="flex-1">
        <Hero lang={lang} />

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="eyebrow">
                <Calendar className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>{copy.eventsEyebrow}</span>
              </span>
              <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">{copy.eventsTitle}</h2>
            </div>

            <Link href={localizedHref(lang, '/events')} className={sectionLink}>
              <span>{copy.eventsLink}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <DemoDataBanner lang={lang} events={previewEvents} />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {previewEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                lang={lang}
                variant="featured"
                onToggleRsvp={handleToggleRsvp}
                onOpenDetails={openEventDetail}
              />
            ))}
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="eyebrow">
                  <Compass className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  <span>{copy.membersEyebrow}</span>
                </span>
                <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">
                  {copy.membersTitle}
                </h2>
              </div>

              <Link href={localizedHref(lang, '/nearby')} className={sectionLink}>
                <span>{copy.membersLink}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Discovery is members-only, so the guest landing always shows
                  this empty state; there is deliberately no guest member card. */}
              <div className="col-span-full flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-paper px-6 py-12 text-center">
                <Users className="h-8 w-8 text-ink/25" aria-hidden="true" />
                <p className="max-w-sm text-xs leading-6 text-ink/70">{copy.membersEmpty}</p>
                <Link href={authHref(lang, 'register')} className="btn-primary px-4 py-2 text-xs">
                  {copy.register}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
      <Footer lang={lang} />
    </div>
  );
}