import React from 'react';
import Link from 'next/link';
import { DROPDOWN_ROWS, LandingDropdown } from '@/components/app/LandingDropdown';
import { LandingSection } from '@/components/app/LandingSectionHeader';
import { LANDING_BUTTON } from '@/components/app/landingStyles';
import type { Language } from '@/lib/i18n';
import type { LandingHostingCopy } from '@/lib/landingContent';
import { authHref, localizedHref } from '@/lib/routes';

/** Hosting: the offer and its buttons, then the numbered steps. */
export function LandingHosting({ lang, copy }: { lang: Language; copy: LandingHostingCopy }) {
  return (
    <LandingSection
      id="hosting"
      titleLead={copy.titleLead}
      titleAccent={copy.titleAccent}
      intro={
        <>
          <p>{copy.intro}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 sm:mt-6 sm:gap-x-7">
            <Link href={authHref(lang, 'register')} className={LANDING_BUTTON}>
              {copy.cta}
            </Link>
            <Link
              href={localizedHref(lang, '/events')}
              className="text-sm font-semibold text-brand underline decoration-brand/30 underline-offset-4 transition hover:decoration-brand sm:text-base"
            >
              {copy.link}
            </Link>
          </div>
        </>
      }
    >
      <ol className={DROPDOWN_ROWS}>
        {copy.steps.map((step) => (
          <li key={step.title}>
            <LandingDropdown title={step.title} number={step.number}>
              <p>{step.body}</p>
            </LandingDropdown>
          </li>
        ))}
      </ol>
    </LandingSection>
  );
}
