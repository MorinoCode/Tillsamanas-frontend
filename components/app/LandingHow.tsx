import React from 'react';
import Link from 'next/link';
import { DROPDOWN_ROWS, LandingDropdown } from '@/components/app/LandingDropdown';
import { LandingSection } from '@/components/app/LandingSectionHeader';
import { splitGuideParagraph } from '@/lib/guideLinks';
import type { Language } from '@/lib/i18n';
import type { LandingHowCopy } from '@/lib/landingContent';
import { localizedHref } from '@/lib/routes';

/** What Tillsamanas is, in text only: the lead, then the questions people ask. */
export function LandingHow({ lang, copy }: { lang: Language; copy: LandingHowCopy }) {
  const used = new Set<number>();
  return (
    <LandingSection id="how" titleLead={copy.titleLead} titleAccent={copy.titleAccent} intro={<p>{copy.lead}</p>}>
      <div className={DROPDOWN_ROWS}>
        {copy.topics.map((topic) => (
          <LandingDropdown key={topic.title} title={topic.title}>
            <p>
              {splitGuideParagraph(topic.body, copy.links, used).map((segment) =>
                typeof segment === 'string' ? (
                  segment
                ) : (
                  <Link
                    key={segment.href}
                    href={localizedHref(lang, segment.href)}
                    className="font-semibold text-brand underline decoration-brand/30 underline-offset-2 transition hover:decoration-brand"
                  >
                    {segment.label}
                  </Link>
                )
              )}
            </p>
          </LandingDropdown>
        ))}
      </div>
    </LandingSection>
  );
}
