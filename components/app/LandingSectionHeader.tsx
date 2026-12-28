import React from 'react';
import Link from 'next/link';
import {
  LANDING_BODY,
  LANDING_COLUMN,
  LANDING_TITLE,
  LANDING_TITLE_BUTTON,
  LANDING_TITLE_PHONE,
} from '@/components/app/landingStyles';

interface SectionLinkProps {
  href: string;
  label: string;
  /** On a phone the rest of the label is only read aloud, so the button fits beside the title. */
  tail?: string;
}

function SectionLink({ href, label, tail }: SectionLinkProps) {
  return (
    <Link href={href} className={LANDING_TITLE_BUTTON}>
      <span>
        {label}{' '}
        {tail && <span className="sr-only sm:not-sr-only">{tail}</span>}
      </span>
    </Link>
  );
}

/** Title and one button on a single row, above a landing carousel. */
export function LandingSectionHeader({
  title,
  href,
  linkLabel,
  linkTail,
}: {
  title: string;
  href: string;
  linkLabel: string;
  linkTail?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2.5 sm:mb-8 sm:gap-5">
      <h2 className={`display min-w-0 text-balance text-ink [-webkit-text-stroke:0.025em_currentColor] sm:text-3xl lg:text-5xl ${LANDING_TITLE_PHONE}`}>
        {title}
      </h2>
      <SectionLink href={href} label={linkLabel} tail={linkTail} />
    </div>
  );
}

/**
 * A text section: title and introduction, then its dropdown rows; side by side on wide screens.
 * The button sits beside the title on small screens and under the introduction on wide ones.
 */
export function LandingSection({
  id,
  dark = false,
  titleLead,
  titleAccent,
  link,
  intro,
  children,
}: {
  id: string;
  dark?: boolean;
  titleLead: string;
  titleAccent?: string;
  link?: SectionLinkProps;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={`grid grid-cols-1 gap-5 py-10 sm:gap-8 sm:py-14 lg:grid-cols-2 lg:items-start lg:gap-0 lg:py-20 ${
        dark ? 'bg-[#12363a] text-surface' : 'bg-surface text-ink'
      }`}
    >
      <div
        className={`grid grid-cols-[1fr_auto] items-center gap-x-2.5 gap-y-3 sm:gap-y-5 lg:sticky lg:top-28 lg:max-w-3xl lg:grid-cols-1 lg:gap-y-7 2xl:max-w-4xl ${LANDING_COLUMN}`}
      >
        <h2 className={`min-w-0 ${link ? '' : 'col-span-full'} ${LANDING_TITLE}`}>
          {titleLead}
          {titleAccent && <span className={dark ? 'text-saffron-light' : 'text-brand'}>{titleAccent}</span>}
        </h2>
        {link && (
          <div className="lg:order-last">
            <SectionLink {...link} />
          </div>
        )}
        {intro && (
          <div className={`col-span-full lg:text-lg lg:leading-9 ${LANDING_BODY}`}>{intro}</div>
        )}
      </div>
      {children}
    </section>
  );
}
