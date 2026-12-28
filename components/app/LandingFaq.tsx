import React from 'react';
import { DROPDOWN_ROWS, LandingDropdown } from '@/components/app/LandingDropdown';
import { LandingSection } from '@/components/app/LandingSectionHeader';
import type { LandingFaqCopy } from '@/lib/landingContent';

/** The questions; each one opens to its answer. */
export function LandingFaq({ copy }: { copy: LandingFaqCopy }) {
  return (
    <LandingSection id="faq" dark titleLead={copy.title}>
      <div className={DROPDOWN_ROWS}>
        {copy.items.map((item) => (
          <LandingDropdown key={item.q} title={item.q}>
            <p>{item.a}</p>
          </LandingDropdown>
        ))}
      </div>
    </LandingSection>
  );
}
