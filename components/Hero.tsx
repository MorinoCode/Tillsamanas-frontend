'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, Calendar, Compass, ShieldCheck } from 'lucide-react';
import { DICTIONARY, Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';

interface HeroProps {
  lang: Language;
}

export const Hero: React.FC<HeroProps> = ({ lang }) => {
  const t = DICTIONARY[lang];
  const isRtl = lang === 'fa';

  const note =
    lang === 'fa'
      ? 'چت فقط پس از پذیرش دعوت باز می‌شود؛ بدون پیام ناخواسته.'
      : lang === 'sv'
        ? 'Chatten öppnas först när en inbjudan accepteras – inga oönskade meddelanden.'
        : 'Chat opens only after an invite is accepted — no unsolicited messages.';

  const caption =
    lang === 'fa' ? 'دورهمی واقعی، نه چت بی‌پایان' : lang === 'sv' ? 'Riktiga träffar, inte oändlig chatt' : 'Real gatherings, not endless chat';

  const placeChip =
    lang === 'fa' ? 'استکهلم · فیکا' : lang === 'sv' ? 'Stockholm · Fika' : 'Stockholm · Fika';

  return (
    <section className="relative overflow-hidden border-b border-line pb-16 pt-10 md:pb-24 md:pt-16">
      <div className="tile-field pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        {/* Copy */}
        <div className="text-center lg:text-start">
          <div className="stamp mx-auto border-brand/35 bg-brand-wash text-brand-deep lg:mx-0">
            <span className="h-1.5 w-1.5 rounded-full bg-saffron" />
            <span>
              {lang === 'fa'
                ? 'جامعه ایرانیان سوئد'
                : lang === 'sv'
                  ? 'Iranska gemenskapen i Sverige'
                  : 'The Iranian community in Sweden'}
            </span>
          </div>

          <h1 className="display mt-6 text-[clamp(2.5rem,6vw,4.5rem)] text-ink">
            {lang === 'fa' ? (
              <>
                دعوت{' '}
                <span className="relative inline-block text-brand">
                  شدی
                  <svg
                    viewBox="0 0 160 10"
                    className="absolute -bottom-2 start-0 h-2.5 w-full text-saffron"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 7.2C42 3.1 96 2.6 157 5.6"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </>
            ) : (
              t.heroTitle
            )}
          </h1>

          <p className="mx-auto mt-5 max-w-[46ch] text-[15px] leading-8 text-ink/70 lg:mx-0">
            {t.heroSub}
          </p>

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[12px] font-semibold text-ink/75 lg:justify-start">
            {t.heroVerbs.map((verb, idx) => (
              <li key={idx} className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rotate-45 bg-saffron" aria-hidden="true" />
                <span>{verb}</span>
              </li>
            ))}
          </ul>

          <div className="mx-auto mt-8 flex max-w-md flex-col items-stretch gap-3 sm:flex-row sm:items-center lg:mx-0">
            <Link
              href={localizedHref(lang, '/events')}
              className="btn-primary px-6 py-3.5 text-[13px]"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'fa' ? 'مشاهده ایونت‌ها' : lang === 'sv' ? 'Utforska evenemang' : 'Explore Events'}</span>
              {isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
            </Link>

            <Link
              href={localizedHref(lang, '/nearby')}
              className="btn-ghost bg-surface px-6 py-3.5 text-[13px]"
            >
              <Compass className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>{lang === 'fa' ? 'افراد نزدیک در سوئد' : lang === 'sv' ? 'Personer i närheten' : 'Find Nearby'}</span>
            </Link>
          </div>

          <p className="mx-auto mt-5 flex max-w-md items-start justify-center gap-2 text-[11px] leading-5 text-ink/65 lg:mx-0 lg:justify-start">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
            <span>{note}</span>
          </p>
        </div>

        {/* Arch portrait: the signature silhouette */}
        <div className="relative mx-auto w-full max-w-[400px]">
          <div
            className="arch-media absolute inset-0 translate-x-2.5 translate-y-2.5 border border-brand/30 sm:translate-x-3.5 sm:translate-y-3.5"
            aria-hidden="true"
          />
          <div className="arch-media relative h-[330px] w-full border border-line bg-raised shadow-xl sm:h-[430px]">
            {/* The hero is the LCP element: priority + an explicit `sizes` lets
                the preload scanner fetch the right width immediately. */}
            <Image
              src="/assets/images/launch/launch-04.jpg"
              alt={
                lang === 'fa'
                  ? 'دورهمی ایرانیان در استکهلم'
                  : lang === 'sv'
                    ? 'Iransk träff i Stockholm'
                    : 'Iranian community gathering in Stockholm'
              }
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 400px"
              className="object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-ink/85 via-ink/30 to-transparent" />
            <div className="absolute inset-x-5 bottom-5">
              <span className="stamp border-ink/20 bg-paper/95 text-ink">{placeChip}</span>
              <p className="mt-2.5 text-[15px] font-bold text-paper">{caption}</p>
            </div>
          </div>

          <div className="stamp absolute -start-2 -top-3 rotate-[-6deg] border-brand/40 bg-surface text-brand-deep shadow-sm sm:-start-4">
            Tillsammans
          </div>
          <div className="stamp absolute -bottom-4 end-2 rotate-[3deg] border-saffron-ink/30 bg-saffron text-ink">
            SVERIGE
          </div>
        </div>
      </div>
    </section>
  );
};
