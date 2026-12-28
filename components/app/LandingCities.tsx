import React from 'react';
import Link from 'next/link';
import { DROPDOWN_ROWS, LandingDropdown, LandingMore } from '@/components/app/LandingDropdown';
import { LandingSection } from '@/components/app/LandingSectionHeader';
import { cityHubForCity, cityHubPath, type SwedishCity } from '@/lib/cities';
import { guidePath } from '@/lib/guides';
import type { Language } from '@/lib/i18n';
import type { LandingGuideLink } from '@/lib/landingContent';
import { localizedHref } from '@/lib/routes';

const GUIDE_LINK = 'block py-2 font-semibold transition-colors hover:text-brand';

/** The cities and the guides, each list behind its title; a city with its own page is a link. */
export function LandingCities({
  lang,
  copy,
}: {
  lang: Language;
  copy: {
    titleLead: string;
    titleAccent: string;
    paragraphs: readonly string[];
    chipsTitle: string;
    /** Swedish names, or a Persian name with the Swedish one below it. */
    chips: readonly (SwedishCity | { fa: string; sv: SwedishCity })[];
    link: string;
    linkTail?: string;
    guidesTitle: string;
    guides: readonly LandingGuideLink[];
    allGuidesLabel: string;
  };
}) {
  const [intro, ...rest] = copy.paragraphs;
  return (
    <LandingSection
      id="cities"
      titleLead={copy.titleLead}
      titleAccent={copy.titleAccent}
      link={{ href: localizedHref(lang, '/events'), label: copy.link, tail: copy.linkTail }}
      intro={
        <>
          <p>{intro}</p>
          <LandingMore lang={lang}>
            {rest.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </LandingMore>
        </>
      }
    >
      <div className={DROPDOWN_ROWS}>
        <LandingDropdown title={copy.chipsTitle}>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-4 pt-1 sm:grid-cols-3">
            {copy.chips.map((chip) => {
              const city = typeof chip === 'string' ? chip : chip.sv;
              const hub = cityHubForCity(city);
              const name = typeof chip === 'string' ? chip : chip.fa;
              return (
                <li key={city} className="font-extrabold leading-tight text-ink sm:text-xl">
                  {hub ? (
                    <Link
                      href={localizedHref(lang, cityHubPath(hub.slug))}
                      className="text-brand underline decoration-brand/30 decoration-2 underline-offset-4 transition hover:decoration-brand"
                    >
                      {name}
                    </Link>
                  ) : (
                    name
                  )}
                  {typeof chip !== 'string' && (
                    <span lang="sv" dir="ltr" className="mt-1.5 block text-[13px] font-semibold text-ink/65 sm:text-sm rtl:text-right">
                      {chip.sv}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </LandingDropdown>

        <LandingDropdown title={copy.guidesTitle}>
          <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {copy.guides.map((guide) => (
              <li key={guide.slug}>
                <Link href={localizedHref(lang, guidePath(guide.slug))} className={`text-ink ${GUIDE_LINK}`}>
                  {guide.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href={localizedHref(lang, '/guides')} className={`text-brand ${GUIDE_LINK}`}>
                {copy.allGuidesLabel}
              </Link>
            </li>
          </ul>
        </LandingDropdown>
      </div>
    </LandingSection>
  );
}
