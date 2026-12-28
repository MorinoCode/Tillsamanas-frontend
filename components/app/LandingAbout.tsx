import React from 'react';
import Image from 'next/image';
import { LandingMore } from '@/components/app/LandingDropdown';
import { LANDING_BODY, LANDING_COLUMN, LANDING_TITLE } from '@/components/app/landingStyles';
import type { Language } from '@/lib/i18n';

/** The about section: one panel in the colour of the photo's own wall, so photo and text read as a single scene. */
export function LandingAbout({
  lang,
  titleLead,
  titleAccent,
  imageAlt,
  paragraphs: [intro, ...rest],
}: {
  lang: Language;
  titleLead: string;
  titleAccent: string;
  imageAlt: string;
  paragraphs: React.ReactNode[];
}) {
  return (
    <section id="about" className="grid grid-cols-1 bg-[#12363a] lg:grid-cols-2">
      <div className="relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[max(34rem,34vw)]">
        <Image
          src="/assets/images/about/dj-tillsamanas.jpg"
          alt={imageAlt}
          fill
          sizes="(max-width: 1023px) 100vw, 50vw"
          className="object-cover"
        />
        <div
          className="absolute inset-y-0 end-0 hidden w-12 from-[#12363a] to-transparent lg:block xl:w-40 ltr:bg-gradient-to-l rtl:bg-gradient-to-r"
          aria-hidden="true"
        />
      </div>

      <div className={`flex flex-col justify-center py-10 sm:py-12 lg:max-w-3xl lg:py-16 2xl:max-w-4xl ${LANDING_COLUMN}`}>
        <h2 className={`text-surface ${LANDING_TITLE}`}>
          {titleLead}
          <span className="text-saffron-light">{titleAccent}</span>
        </h2>
        <p className={`mt-4 text-surface/90 sm:mt-7 lg:text-lg lg:leading-9 2xl:text-xl 2xl:leading-10 ${LANDING_BODY}`}>{intro}</p>
        <div className="mt-2 text-surface">
          <LandingMore lang={lang}>
            {rest.map((paragraph, index) => (
              <p key={index} className={`text-surface/75 2xl:text-lg 2xl:leading-9 ${LANDING_BODY}`}>
                {paragraph}
              </p>
            ))}
          </LandingMore>
        </div>
      </div>
    </section>
  );
}
