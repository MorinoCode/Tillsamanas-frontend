import React from 'react';
import Link from 'next/link';
import { DROPDOWN_ROWS, LandingDropdown } from '@/components/app/LandingDropdown';
import { LandingSection } from '@/components/app/LandingSectionHeader';
import { eventsFilterHref } from '@/lib/eventFilters';
import { categoryLabel, type EventCategory, type Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';

const EVENTS_OF: Record<Language, (category: string) => string> = {
  fa: (category) => `ایونت‌های ${category}`,
  sv: (category) => `Visa evenemang: ${category}`,
  en: (category) => `See events: ${category}`,
};

/** The categories; each one opens to its description and a link to its events. */
export function LandingCategories({
  lang,
  copy,
}: {
  lang: Language;
  copy: {
    titleLead: string;
    titleAccent: string;
    intro: string;
    link: string;
    linkTail?: string;
    items: readonly { category: EventCategory; body: string }[];
  };
}) {
  return (
    <LandingSection
      id="categories"
      dark
      titleLead={copy.titleLead}
      titleAccent={copy.titleAccent}
      link={{ href: localizedHref(lang, '/events'), label: copy.link, tail: copy.linkTail }}
      intro={<p>{copy.intro}</p>}
    >
      <ul className={DROPDOWN_ROWS}>
        {copy.items.map((item) => {
          const label = categoryLabel(item.category, lang);
          return (
            <li key={item.category}>
              <LandingDropdown title={label}>
                <p>{item.body}</p>
                <Link
                  href={eventsFilterHref(lang, { category: item.category })}
                  className="mt-1 inline-flex min-h-11 items-center font-semibold text-saffron-light underline decoration-saffron-light/40 underline-offset-4 transition hover:decoration-saffron-light"
                >
                  {EVENTS_OF[lang](label)}
                </Link>
              </LandingDropdown>
            </li>
          );
        })}
      </ul>
    </LandingSection>
  );
}
