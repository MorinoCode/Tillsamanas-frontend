'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Hero } from '@/components/Hero';
import { Footer } from '@/components/Footer';
import { DemoDataBanner } from '@/components/app/DemoData';
import { EventCard } from '@/components/app/EventCard';
import { eventPageHref, isPublicEventPage } from '@/lib/eventPages';
import { cityHubForCity, cityHubPath } from '@/lib/cities';
import { guidePath } from '@/lib/guides';
import { categoryLabel } from '@/lib/i18n';
import { useApp } from '@/context/AppContext';
import { authHref, localizedHref } from '@/lib/routes';
import { LANDING_SECTIONS, type LandingSafetyIcon } from '@/lib/landingContent';
import {
  ArrowRight,
  Calendar,
  Compass,
  Eye,
  Flag,
  Globe2,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserPlus,
  Users,
} from '@/components/icons';

/** The two prefixed landings share one implementation; only the copy differs. */
const HOW_ICONS = { globe: Globe2, lock: Lock, pin: MapPin } as const;
const SAFETY_ICONS: Record<LandingSafetyIcon, typeof Lock> = {
  lock: Lock,
  flag: Flag,
  eye: Eye,
  shield: ShieldCheck,
};
export type LandingLanguage = 'en' | 'sv';

interface LandingCopy {
  eventsEyebrow: string;
  eventsTitle: string;
  eventsLink: string;
  eventsEmpty: string;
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
    eventsEmpty: 'No upcoming public events are listed right now. Check the full calendar or host the next gathering.',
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
    eventsEmpty: 'Inga kommande publika evenemang visas just nu. Öppna kalendern eller skapa nästa träff.',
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
  const sections = LANDING_SECTIONS[lang];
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
  const inlineLink =
    'inline-flex items-center gap-1.5 border-b-2 border-brand pb-1 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink';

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

          {previewEvents.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {previewEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  lang={lang}
                  variant="featured"
                  href={isPublicEventPage(event) ? eventPageHref(lang, event.id) : undefined}
                  onToggleRsvp={handleToggleRsvp}
                  onOpenDetails={openEventDetail}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-surface px-6 py-12 text-center">
              <Calendar className="h-8 w-8 text-ink/25" aria-hidden="true" />
              <p className="max-w-sm text-xs leading-6 text-ink/70">{copy.eventsEmpty}</p>
              <Link href={localizedHref(lang, '/events')} className="btn-primary px-4 py-2 text-xs">
                {copy.eventsLink}
              </Link>
            </div>
          )}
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

        {/* About — the navbar links to /#about in every language, so the
            prefixed landings carry the same anchor and long-form copy. */}
        <section id="about" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 md:py-20">
          <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-14">
            <div className="relative mx-auto w-full max-w-sm">
              <div
                className="arch-media absolute inset-0 translate-x-2.5 translate-y-2.5 border border-saffron/40"
                aria-hidden="true"
              />
              <div className="arch-media relative h-80 w-full border border-line bg-raised md:h-[380px]">
                <Image
                  src="/assets/images/about/dj-tillsamanas.jpg"
                  alt={sections.about.imageAlt}
                  fill
                  sizes="(max-width: 768px) 100vw, 384px"
                  className="object-cover"
                />
              </div>
            </div>

            <div>
              <span className="eyebrow">
                <Sparkles className="h-3.5 w-3.5 text-saffron-ink" aria-hidden="true" />
                <span>{sections.about.eyebrow}</span>
              </span>
              <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">
                {sections.about.titleLead}
                <span className="text-brand">{sections.about.titleAccent}</span>
              </h2>
              {sections.about.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-4 text-sm leading-7 text-ink/70">
                  {paragraph}
                </p>
              ))}
              <div className="mt-6 flex flex-wrap gap-2">
                {sections.about.stamps.map((stamp) => (
                  <span key={stamp} className="stamp border-line text-ink/70">
                    {stamp}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <div className="mb-10 text-center">
              <span className="eyebrow justify-center">
                <span className="h-1.5 w-1.5 rotate-45 bg-saffron" />
                <span>{sections.how.eyebrow}</span>
              </span>
              <h2 className="display mt-2 text-2xl text-ink">
                {sections.how.titleLead}
                <span className="text-brand">{sections.how.titleAccent}</span>
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-ink/70">
                <strong className="text-ink">{sections.how.introHighlight}</strong>
                {sections.how.introAfter}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {sections.how.cards.map((card) => {
                const Icon = HOW_ICONS[card.icon];
                return (
                  <div key={card.title} className="rounded-2xl border border-line bg-paper p-5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-wash text-brand">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-3.5 text-sm font-bold text-ink">{card.title}</h3>
                    <p className="mt-1.5 text-xs leading-6 text-ink/70">{card.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Categories */}
        <section id="categories" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 md:py-20">
          <div className="mb-8 max-w-2xl">
            <span className="eyebrow">
              <Ticket className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>{sections.categories.eyebrow}</span>
            </span>
            <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">
              {sections.categories.titleLead}
              <span className="text-brand">{sections.categories.titleAccent}</span>
            </h2>
            <p className="mt-2 text-xs leading-6 text-ink/70">{sections.categories.intro}</p>
          </div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sections.categories.items.map((item) => (
              <li key={item.category} className="rounded-2xl border border-line bg-surface p-4">
                <h3 className="text-sm font-bold text-ink">
                  {categoryLabel(item.category, lang)}
                </h3>
                <p className="mt-1 text-xs leading-6 text-ink/70">{item.body}</p>
              </li>
            ))}
          </ul>

          <Link href={localizedHref(lang, '/events')} className={`${sectionLink} mt-6`}>
            <span>{sections.categories.link}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>

        {/* Cities */}
        <section id="cities" className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.1fr_0.9fr]">
            <div>
              <span className="eyebrow">
                <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>{sections.cities.eyebrow}</span>
              </span>
              <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">
                {sections.cities.titleLead}
                <span className="text-brand">{sections.cities.titleAccent}</span>
              </h2>
              {sections.cities.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-4 text-sm leading-7 text-ink/70">
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="rounded-2xl border border-line bg-paper p-6">
              <h3 className="text-sm font-bold text-ink">{sections.cities.chipsTitle}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {sections.cities.chips.map((city) => {
                  const hub = cityHubForCity(city);
                  return (
                    <li
                      key={city}
                      className="rounded-full border border-line bg-surface text-[11px] font-semibold text-ink/75 transition hover:border-brand hover:text-brand"
                    >
                      {hub ? (
                        <Link
                          href={localizedHref(lang, cityHubPath(hub.slug))}
                          className="inline-flex items-center px-3 py-1.5"
                        >
                          {city}
                        </Link>
                      ) : (
                        <span className="inline-flex items-center px-3 py-1.5">{city}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <Link href={localizedHref(lang, '/events')} className={`${inlineLink} mt-5`}>
                <span>{sections.cities.link}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>

              <div className="mt-6 border-t border-line pt-5">
                <h3 className="text-sm font-bold text-ink">{sections.cities.guidesTitle}</h3>
                <ul className="mt-3 flex flex-col gap-2.5">
                  {sections.cities.guides.map((guide) => (
                    <li key={guide.slug}>
                      <Link
                        href={localizedHref(lang, guidePath(guide.slug))}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline"
                      >
                        <span>{guide.label}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      href={localizedHref(lang, '/guides')}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-ink/70 hover:text-brand hover:underline"
                    >
                      <span>{sections.cities.allGuidesLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Safety */}
        <section id="safety" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 md:py-20">
          <div className="mb-8 max-w-2xl">
            <span className="eyebrow">
              <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>{sections.safety.eyebrow}</span>
            </span>
            <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">
              {sections.safety.titleLead}
              <span className="text-brand">{sections.safety.titleAccent}</span>
            </h2>
            <p className="mt-2 text-xs leading-6 text-ink/70">{sections.safety.intro}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {sections.safety.cards.map((card) => {
              const Icon = SAFETY_ICONS[card.icon];
              return (
                <div key={card.title} className="rounded-2xl border border-line bg-surface p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-wash text-brand">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-3.5 text-sm font-bold text-ink">{card.title}</h3>
                  <p className="mt-1.5 text-xs leading-6 text-ink/70">{card.body}</p>
                </div>
              );
            })}
          </div>

          <p className="mt-6 text-xs leading-6 text-ink/70">
            {sections.safety.noteLead}
            <Link
              href={localizedHref(lang, '/guidelines')}
              className="font-bold text-brand hover:underline"
            >
              {sections.safety.guidelines}
            </Link>
            {sections.safety.noteMid}
            <Link
              href={localizedHref(lang, '/privacy')}
              className="font-bold text-brand hover:underline"
            >
              {sections.safety.privacy}
            </Link>
            {sections.safety.noteEnd}
          </p>
          <p className="mt-3 text-xs leading-6 text-ink/70">
            {sections.safety.guideLead}
            <Link
              href={localizedHref(lang, guidePath(sections.safety.guideSlug))}
              className="font-bold text-brand hover:underline"
            >
              {sections.safety.guideLabel}
            </Link>
            {sections.safety.guideEnd}
          </p>
        </section>

        {/* Hosting */}
        <section id="hosting" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <span className="eyebrow">
                <UserPlus className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>{sections.hosting.eyebrow}</span>
              </span>
              <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">
                {sections.hosting.titleLead}
                <span className="text-brand">{sections.hosting.titleAccent}</span>
              </h2>
              <p className="mt-2 text-xs leading-6 text-ink/70">{sections.hosting.intro}</p>
            </div>

            <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {sections.hosting.steps.map((step) => (
                <li key={step.title} className="rounded-2xl border border-line bg-paper p-5">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-wash text-xs font-extrabold text-brand"
                  >
                    {step.number}
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-ink">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-6 text-ink/70">{step.body}</p>
                </li>
              ))}
            </ol>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link
                href={authHref(lang, 'register')}
                className="btn-primary px-4 py-2.5 text-xs"
              >
                {sections.hosting.cta}
              </Link>
              <Link href={localizedHref(lang, '/events')} className={inlineLink}>
                <span>{sections.hosting.link}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="mb-7 flex items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <span className="eyebrow">{sections.faq.eyebrow}</span>
              <h2 className="display mt-2 text-2xl text-ink">{sections.faq.title}</h2>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-stamp text-ink/65">
              {sections.faq.aside}
            </span>
          </div>

          <div className="flex flex-col">
            {sections.faq.items.map((item) => (
              <div
                key={item.q}
                className="grid gap-1.5 border-b border-line py-5 sm:grid-cols-[1fr_1.6fr] sm:gap-8"
              >
                <h3 className="text-sm font-bold leading-6 text-ink">{item.q}</h3>
                <p className="text-xs leading-6 text-ink/70">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
      <Footer lang={lang} />
    </div>
  );
}