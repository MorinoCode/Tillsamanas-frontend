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
import { localizedHref } from '@/lib/routes';
import { PERSIAN_HOW, PERSIAN_LANDING_SECTIONS } from '@/lib/persianLandingContent';
import { useApp } from '@/context/AppContext';
import type { HomeCard, HomeMember } from '@/lib/types';
import { Calendar, Users } from '@/components/icons';

export const HomeClient: React.FC<{ cards: HomeCard[]; members: HomeMember[] }> = ({
  cards,
  members,
}) => {
  const router = useRouter();
  const {
    isAuthenticated,
    isAuthLoading,
    lang,
  } = useApp();

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      router.replace(localizedHref(lang, '/events'));
    }
  }, [isAuthenticated, isAuthLoading, router, lang]);

  // Do NOT gate the landing on isAuthLoading: that flag starts true, so the
  // prerendered HTML contained only a spinner (no hero, events or members) for
  // every crawler and first paint. Only a signed-in visitor is held back while
  // the redirect to /events runs.
  if (isAuthenticated) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  // Discovery is members-only: a guest gets public events, never real profiles.
  const persian = PERSIAN_LANDING_SECTIONS;

  return (
    <>
      <div className="flex-1">
        <Hero lang={lang} />

        {/* Featured events */}
        <section className="py-10 sm:py-16">
          <div className="mx-auto max-w-7xl px-5 sm:px-6">
            <LandingSectionHeader
              title={lang === 'fa' ? 'دورهمی‌ها و ایونت‌های منتخب' : 'Featured Events in Sweden'}
              href={localizedHref(lang, '/events')}
              linkLabel={lang === 'fa' ? 'مشاهده' : 'View all'}
              linkTail={lang === 'fa' ? 'تمام رویدادها' : 'events'}
            />

            {cards.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-surface px-6 py-14 text-center">
                <Calendar className="h-8 w-8 text-ink/30" aria-hidden="true" />
                <p className="max-w-sm text-xs leading-6 text-ink/70">
                  {lang === 'fa'
                    ? 'هنوز رویدادی منتشر نشده. اولین دورهمی را تو بساز.'
                    : lang === 'sv'
                      ? 'Inga evenemang publicerade än. Skapa den första träffen.'
                      : 'No events published yet. Host the first gathering.'}
                </p>
                <Link
                  href={localizedHref(lang, '/events')}
                  className="btn-primary px-4 py-2 text-xs"
                >
                  {lang === 'fa' ? 'دیدن صفحه رویدادها' : lang === 'sv' ? 'Till evenemangen' : 'Go to events'}
                </Link>
              </div>
            )}
          </div>
          {cards.length > 0 && <FeaturedEvents cards={cards} lang={lang} />}
        </section>

        {/* Members */}
        <section className="border-y border-line bg-surface py-10 sm:py-16">
          <div className="mx-auto max-w-7xl px-5 sm:px-6">
            <LandingSectionHeader
              title={lang === 'fa' ? 'اعضای تصادفی برای آشنایی' : 'Random Members to Meet'}
              href={localizedHref(lang, '/nearby')}
              linkLabel={lang === 'fa' ? 'مشاهده' : 'Browse'}
              linkTail={lang === 'fa' ? 'اعضای نزدیک' : 'random members'}
            />

            {/* Discovery is members-only: these cards are written in the admin
                panel, and no real profile ever reaches the guest landing. */}
            {members.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-paper px-6 py-12 text-center">
                <Users className="h-8 w-8 text-ink/25" />
                <p className="max-w-sm text-xs leading-6 text-ink/70">
                  {lang === 'fa'
                    ? 'پروفایل اعضا فقط برای اعضای واردشده نمایش داده می‌شود. وارد شوید تا آدم‌های همین حوالی را ببینید.'
                    : 'Member profiles are visible to signed-in members only. Sign in to see people nearby.'}
                </p>
                <Link href={localizedHref(lang, '/auth/register')} className="btn-primary px-4 py-2 text-xs">
                  {lang === 'fa' ? 'ساخت حساب' : 'Create account'}
                </Link>
              </div>
            )}
          </div>
          {members.length > 0 && <HomeMembers members={members} lang={lang} />}
        </section>

        {/* About */}
        <LandingAbout
          lang={lang}
          titleLead="آدم‌ها "
          titleAccent="نزدیک‌تر از اونی‌ان که فکر می‌کنی"
          imageAlt="دی‌جی در دورهمی تیل‌ساماناس"
          paragraphs={[
            'نباید این‌قدر سخت باشه که آدم‌هایی رو پیدا کنی که حالت رو می‌فهمن. کسانی که می‌دونن یک دورهمی گرم ایرانی در غروب‌های زمستانی استکهلم چه صدایی داره، که توی همون خاطره‌ها و گروه‌چت‌هان، که لازم نیست چیزی براشون توضیح بدی.',
            <React.Fragment key="tillsamanas">
              کل <strong className="text-surface">تیل‌ساماناس</strong> همینه. می‌بینی کی نزدیکته،
              دعوتش می‌کنی به یک ایونت واقعی یا یک برنامه پیشنهاد می‌دی، و گفت‌وگو وقتی باز
              می‌شه که قبول کنه.
            </React.Fragment>,
          ]}
        />

        {/* What is Tillsamanas */}
        <LandingHow lang={lang} copy={PERSIAN_HOW} />

        {/* Categories */}
        <LandingCategories lang={lang} copy={persian.categories} />

        {/* Cities */}
        <LandingCities lang={lang} copy={persian.cities} />

        {/* Safety */}
        <LandingSafety lang={lang} copy={persian.safety} />

        {/* Hosting */}
        <LandingHosting lang={lang} copy={persian.hosting} />

        {/* FAQ */}
        <LandingFaq copy={persian.faq} />
      </div>
      <Footer lang={lang} />
    </>
  );
};
