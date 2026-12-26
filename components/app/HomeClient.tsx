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
import { localizedHref } from '@/lib/routes';
import { PERSIAN_LANDING_SECTIONS } from '@/lib/persianLandingContent';
import { useApp } from '@/context/AppContext';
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

const SAFETY_ICONS = {
  lock: Lock,
  flag: Flag,
  eye: Eye,
  shield: ShieldCheck,
} as const;

export const HomeClient: React.FC = () => {
  const router = useRouter();
  const {
    events,
    handleToggleRsvp,
    openEventDetail,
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

  const previewEvents = events.slice(0, 3);
  // Discovery is members-only: a guest gets public events, never real profiles.
  const persian = PERSIAN_LANDING_SECTIONS;
  const sectionLink =
    'inline-flex items-center gap-1.5 self-start border-b-2 border-brand pb-1 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink sm:self-end';

  return (
    <>
      <div className="flex-1">
        <Hero lang={lang} />

        {/* Featured events */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="eyebrow">
                <Calendar className="h-3.5 w-3.5 text-brand" />
                <span>{lang === 'fa' ? 'تقویم جامعه' : 'Community calendar'}</span>
              </span>
              <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">
                {lang === 'fa' ? 'دورهمی‌ها و ایونت‌های منتخب' : 'Featured Events in Sweden'}
              </h2>
              <p className="mt-2 max-w-xl text-xs leading-6 text-ink/70">
                {lang === 'fa'
                  ? 'فیکا، شب شعر، کنسرت و پیاده‌روی — رویدادهایی که واقعاً در شهر شما برگزار می‌شوند.'
                  : 'Fika, poetry nights, concerts and walks — events actually happening in your city.'}
              </p>
            </div>

            <Link
              href={localizedHref(lang, '/events')}
              className="inline-flex items-center gap-1.5 self-start border-b-2 border-brand pb-1 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink sm:self-end"
            >
              <span>{lang === 'fa' ? 'مشاهده تمام رویدادها' : 'View all events'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <DemoDataBanner lang={lang} events={previewEvents} />

          {previewEvents.length === 0 ? (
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
          ) : (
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
          )}
        </section>

        {/* Members */}
        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="eyebrow">
                  <Compass className="h-3.5 w-3.5 text-brand" />
                  <span>{lang === 'fa' ? 'آدم‌های همین حوالی' : 'People nearby'}</span>
                </span>
                <h2 className="display mt-2 text-2xl text-ink sm:text-3xl">
                  {lang === 'fa' ? 'اعضای تصادفی برای آشنایی' : 'Random Members to Meet'}
                </h2>
                <p className="mt-2 max-w-xl text-xs leading-6 text-ink/70">
                  {lang === 'fa'
                    ? 'از هر شهری در سوئد؛ یک دعوت بفرست یا یک فیکا پیشنهاد بده.'
                    : 'From cities across Sweden — send an invite or suggest a fika.'}
                </p>
              </div>

              <Link
                href={localizedHref(lang, '/nearby')}
                className="inline-flex items-center gap-1.5 self-start border-b-2 border-brand pb-1 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink sm:self-end"
              >
                <span>{lang === 'fa' ? 'دیدن اعضای نزدیک' : 'Browse random members'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Discovery is members-only, so the guest landing always shows
                  this empty state; there is deliberately no guest member card. */}
              <div className="col-span-full flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-paper px-6 py-12 text-center">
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
            </div>
          </div>
        </section>

        {/* About */}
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
                  alt="دی‌جی در دورهمی تیل‌ساماناس"
                  fill
                  sizes="(max-width: 768px) 100vw, 384px"
                  className="object-cover"
                />
              </div>
            </div>

            <div>
              <span className="eyebrow">
                <Sparkles className="h-3.5 w-3.5 text-saffron-ink" aria-hidden="true" />
                <span>{lang === 'fa' ? 'کمی نزدیک‌تر' : 'Closer than you think'}</span>
              </span>
              <h3 className="display mt-2 text-2xl text-ink sm:text-3xl">
                آدم‌ها <span className="text-brand">نزدیک‌تر از اونی‌ان که فکر می‌کنی</span>
              </h3>
              <p className="mt-4 text-sm leading-7 text-ink/70">
                نباید این‌قدر سخت باشه که آدم‌هایی رو پیدا کنی که حالت رو می‌فهمن. کسانی که
                می‌دونن یک دورهمی گرم ایرانی در غروب‌های زمستانی استکهلم چه صدایی داره، که توی
                همون خاطره‌ها و گروه‌چت‌هان، که لازم نیست چیزی براشون توضیح بدی.
              </p>
              <p className="mt-3 text-sm leading-7 text-ink/70">
                کل <strong className="text-ink">تیل‌ساماناس</strong> همینه. می‌بینی کی نزدیکته،
                دعوتش می‌کنی به یک ایونت واقعی یا یک برنامه پیشنهاد می‌دی، و گفت‌وگو وقتی باز
                می‌شه که قبول کنه.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <span className="stamp border-line text-ink/70">دیالوگ بعد از دعوت</span>
                <span className="stamp border-line text-ink/70">FA · SV · EN</span>
                <span className="stamp border-line text-ink/70">حضوری در سوئد</span>
              </div>
            </div>
          </div>
        </section>

        {/* What is Tillsamanas */}
        <section id="how" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <div className="mb-10 text-center">
              <span className="eyebrow justify-center">
                <span className="h-1.5 w-1.5 rotate-45 bg-saffron" />
                <span>Tillsammans</span>
              </span>
              <h3 className="display mt-2 text-2xl text-ink">
                تیل‌ساماناس <span className="text-brand">چیه؟</span>
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-ink/70">
                <strong className="text-ink">Tillsammans</strong> واژه‌ای اصیل در زبان سوئدی
                به‌معنای «با هم» است.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-line bg-paper p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-wash text-brand">
                  <Globe2 className="h-5 w-5" />
                </span>
                <h4 className="mt-3.5 text-sm font-bold text-ink">در سراسر سوئد فعال</h4>
                <p className="mt-1.5 text-xs leading-6 text-ink/70">
                  استکهلم، یوتبوری، مالمو، اوپسالا، وستروس و همه شهرها — بدون لیست انتظار و
                  کاملاً فعال.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-paper p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-saffron-wash text-saffron-ink">
                  <Lock className="h-5 w-5" />
                </span>
                <h4 className="mt-3.5 text-sm font-bold text-ink">چت امن و مشروط (Gated)</h4>
                <p className="mt-1.5 text-xs leading-6 text-ink/70">
                  هیچ پیام اسپم یا ناخواسته‌ای وجود ندارد؛ گفت‌وگو فقط بعد از پذیرش دعوت باز
                  می‌شود.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-paper p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-wash text-brand">
                  <MapPin className="h-5 w-5" />
                </span>
                <h4 className="mt-3.5 text-sm font-bold text-ink">فارسی · Svenska · English</h4>
                <p className="mt-1.5 text-xs leading-6 text-ink/70">
                  سه زبان، راست‌به‌چپ و چپ‌به‌راست، با پشتیبانی کامل از کرون سوئد (SEK).
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section id="categories" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 md:py-20">
          <div className="mb-8 max-w-2xl">
            <span className="eyebrow">
              <Ticket className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>{persian.categories.eyebrow}</span>
            </span>
            <h3 className="display mt-2 text-2xl text-ink sm:text-3xl">
              {persian.categories.titleLead}
              <span className="text-brand">{persian.categories.titleAccent}</span>
            </h3>
            <p className="mt-2 text-xs leading-6 text-ink/70">{persian.categories.intro}</p>
          </div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {persian.categories.items.map((item) => (
              <li key={item.title} className="rounded-2xl border border-line bg-surface p-4">
                <h4 className="text-sm font-bold text-ink">{item.title}</h4>
                <p className="mt-1 text-xs leading-6 text-ink/70">{item.body}</p>
              </li>
            ))}
          </ul>

          <Link
            href={localizedHref(lang, '/events')}
            className={`${sectionLink} mt-6`}
          >
            <span>{persian.categories.link}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>

        {/* Cities */}
        <section id="cities" className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.1fr_0.9fr]">
            <div>
              <span className="eyebrow">
                <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>{persian.cities.eyebrow}</span>
              </span>
              <h3 className="display mt-2 text-2xl text-ink sm:text-3xl">
                {persian.cities.titleLead}
                <span className="text-brand">{persian.cities.titleAccent}</span>
              </h3>
              {persian.cities.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-4 text-sm leading-7 text-ink/70">
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="rounded-2xl border border-line bg-paper p-6">
              <h4 className="text-sm font-bold text-ink">{persian.cities.chipsTitle}</h4>
              <ul className="mt-4 flex flex-wrap gap-2">
                {persian.cities.chips.map((city) => {
                  const hub = cityHubForCity(city.sv);
                  const chip = (
                    <>
                      <span>{city.fa}</span>
                      <span aria-hidden="true" className="text-ink/35">
                        ·
                      </span>
                      <span lang="sv" dir="ltr" className="text-ink/55">
                        {city.sv}
                      </span>
                    </>
                  );
                  return (
                    <li
                      key={city.sv}
                      className="rounded-full border border-line bg-surface text-[11px] font-semibold text-ink/75 transition hover:border-brand hover:text-brand"
                    >
                      {hub ? (
                        <Link
                          href={localizedHref(lang, cityHubPath(hub.slug))}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5"
                        >
                          {chip}
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5">{chip}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <Link
                href={localizedHref(lang, '/events')}
                className="mt-5 inline-flex items-center gap-1.5 border-b-2 border-brand pb-1 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink"
              >
                <span>{persian.cities.link}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <div className="mt-6 border-t border-line pt-5">
                <h4 className="text-sm font-bold text-ink">{persian.cities.guidesTitle}</h4>
                <ul className="mt-3 flex flex-col gap-2.5">
                  {persian.cities.guides.map((guide) => (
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
                      <span>{persian.cities.allGuidesLabel}</span>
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
              <span>{persian.safety.eyebrow}</span>
            </span>
            <h3 className="display mt-2 text-2xl text-ink sm:text-3xl">
              {persian.safety.titleLead}
              <span className="text-brand">{persian.safety.titleAccent}</span>
            </h3>
            <p className="mt-2 text-xs leading-6 text-ink/70">{persian.safety.intro}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {persian.safety.cards.map((card) => {
              const Icon = SAFETY_ICONS[card.icon];
              return (
                <div key={card.title} className="rounded-2xl border border-line bg-surface p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-wash text-brand">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h4 className="mt-3.5 text-sm font-bold text-ink">{card.title}</h4>
                  <p className="mt-1.5 text-xs leading-6 text-ink/70">{card.body}</p>
                </div>
              );
            })}
          </div>

          <p className="mt-6 text-xs leading-6 text-ink/70">
            {persian.safety.noteLead}
            <Link
              href={localizedHref(lang, '/guidelines')}
              className="font-bold text-brand hover:underline"
            >
              {persian.safety.guidelines}
            </Link>
            {persian.safety.noteMid}
            <Link
              href={localizedHref(lang, '/privacy')}
              className="font-bold text-brand hover:underline"
            >
              {persian.safety.privacy}
            </Link>
            {persian.safety.noteEnd}
          </p>
        </section>

        {/* Hosting */}
        <section id="hosting" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <span className="eyebrow">
                <UserPlus className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>{persian.hosting.eyebrow}</span>
              </span>
              <h3 className="display mt-2 text-2xl text-ink sm:text-3xl">
                {persian.hosting.titleLead}
                <span className="text-brand">{persian.hosting.titleAccent}</span>
              </h3>
              <p className="mt-2 text-xs leading-6 text-ink/70">{persian.hosting.intro}</p>
            </div>

            <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {persian.hosting.steps.map((step) => (
                <li key={step.title} className="rounded-2xl border border-line bg-paper p-5">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-wash text-xs font-extrabold text-brand"
                  >
                    {step.number}
                  </span>
                  <h4 className="mt-3 text-sm font-bold text-ink">{step.title}</h4>
                  <p className="mt-1.5 text-xs leading-6 text-ink/70">{step.body}</p>
                </li>
              ))}
            </ol>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link
                href={localizedHref(lang, '/auth/register')}
                className="btn-primary px-4 py-2.5 text-xs"
              >
                {persian.hosting.cta}
              </Link>
              <Link
                href={localizedHref(lang, '/events')}
                className="inline-flex items-center gap-1.5 border-b-2 border-brand pb-1 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink"
              >
                <span>{persian.hosting.link}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="mb-7 flex items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <span className="eyebrow">FAQ</span>
              <h3 className="display mt-2 text-2xl text-ink">سؤالات متداول</h3>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-stamp text-ink/65">
              {lang === 'fa' ? 'همه چیز روشن' : 'Good to know'}
            </span>
          </div>

          <div className="flex flex-col">
            {[
              {
                q: 'چطور با افراد جدید ارتباط برقرار کنم؟',
                a: 'شما می‌توانید پروفایل‌های ایرانیان نزدیک خود را در بخش «نزدیک» مشاهده کنید و آن‌ها را به یک رویداد دعوت کنید یا پیشنهاد یک قرار دوستانه (مثل فیکا یا قهوه) بدهید. پس از پذیرش، چت باز می‌شود.',
              },
              {
                q: 'آیا ساخت رویداد در تیل‌ساماناس رایگان است؟',
                a: 'بله! هر کاربری می‌تواند در کمتر از یک دقیقه دورهمی، شب مافیا، فیکا، پیاده‌روی یا جشن خود را بسازد و افراد علاقه‌مند را جذب کند.',
              },
              {
                q: 'چگونه از حریم خصوصی من محافظت می‌شود؟',
                a: 'شما در هر زمان می‌توانید با فعال کردن «حالت خصوصی» در بخش پروفایل، موقعیت و پروفایل خود را از رادار افراد نزدیک مخفی نگه دارید.',
              },
            ].map((faq, i) => (
              <div key={i} className="grid gap-1.5 border-b border-line py-5 sm:grid-cols-[1fr_1.6fr] sm:gap-8">
                <h4 className="text-sm font-bold leading-6 text-ink">{faq.q}</h4>
                <p className="text-xs leading-6 text-ink/70">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
      <Footer lang={lang} />
    </>
  );
};
