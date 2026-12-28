import React from 'react';
import Link from 'next/link';
import { DROPDOWN_ROWS, LandingDropdown } from '@/components/app/LandingDropdown';
import { LandingSection } from '@/components/app/LandingSectionHeader';
import { guidePath } from '@/lib/guides';
import type { Language } from '@/lib/i18n';
import type { LandingSafetyCopy } from '@/lib/landingContent';
import { localizedHref } from '@/lib/routes';

/** The safety rules, and last the first-meetup advice with its links. */
export function LandingSafety({ lang, copy }: { lang: Language; copy: LandingSafetyCopy }) {
  const link = (path: string, label: string) => (
    <Link
      href={localizedHref(lang, path)}
      className="font-semibold text-saffron-light underline decoration-saffron-light/40 underline-offset-4 transition hover:decoration-saffron-light"
    >
      {label}
    </Link>
  );
  return (
    <LandingSection id="safety" dark titleLead={copy.titleLead} titleAccent={copy.titleAccent} intro={<p>{copy.intro}</p>}>
      <div className={DROPDOWN_ROWS}>
        {copy.cards.map((card) => (
          <LandingDropdown key={card.title} title={card.title}>
            <p>{card.body}</p>
          </LandingDropdown>
        ))}
        <LandingDropdown title={copy.noteTitle}>
          <p>
            {copy.noteLead}
            {link('/guidelines', copy.guidelines)}
            {copy.noteMid}
            {link('/privacy', copy.privacy)}
            {copy.noteEnd}
          </p>
          <p className="mt-3">
            {copy.guideLead}
            {link(guidePath(copy.guideSlug), copy.guideLabel)}
            {copy.guideEnd}
          </p>
        </LandingDropdown>
      </div>
    </LandingSection>
  );
}
