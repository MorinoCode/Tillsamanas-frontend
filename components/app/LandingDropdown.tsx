import React from 'react';
import { LANDING_BODY, LANDING_COLUMN } from '@/components/app/landingStyles';
import type { Language } from '@/lib/i18n';
import styles from './LandingDropdown.module.css';

/** For the list that holds the dropdown rows: a rule above, between and below them. */
export const DROPDOWN_ROWS = styles.rows;

const MORE: Record<Language, string> = { fa: 'ادامه', sv: 'Läs mer', en: 'Read more' };

/** A title that opens its text. Closed text stays in the HTML, for search engines and find-in-page. */
export function LandingDropdown({
  title,
  number,
  children,
}: {
  title: string;
  number?: string;
  children: React.ReactNode;
}) {
  return (
    <details className={styles.dropdown}>
      <summary
        className={`flex min-h-[3.25rem] items-center gap-3 py-3 sm:py-4 lg:py-5 ${styles.summary} ${LANDING_COLUMN}`}
      >
        {number && (
          <span aria-hidden="true" className="w-7 flex-none text-2xl font-extrabold leading-none text-saffron sm:w-10 sm:text-4xl">
            {number}
          </span>
        )}
        <h3 className="min-w-0 flex-1 text-base font-extrabold leading-7 sm:text-xl 2xl:text-2xl">{title}</h3>
      </summary>
      <div className={`pb-5 sm:pb-7 2xl:text-lg 2xl:leading-9 ${styles.body} ${LANDING_BODY} ${LANDING_COLUMN}`}>
        {children}
      </div>
    </details>
  );
}

/** The rest of an introduction, behind a small "read more". */
export function LandingMore({ lang, children }: { lang: Language; children: React.ReactNode }) {
  return (
    <details className={styles.dropdown}>
      <summary className={`inline-flex min-h-11 items-center gap-2 text-sm font-semibold sm:text-base ${styles.summary}`}>
        {MORE[lang]}
      </summary>
      <div className="flex flex-col gap-4 pt-1">{children}</div>
    </details>
  );
}
