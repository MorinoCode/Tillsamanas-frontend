'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LANDING_COLUMN } from '@/components/app/landingStyles';
import { BrandMark } from '@/components/ui/BrandMark';
import { CITY_HUBS, cityHubPath } from '@/lib/cities';
import { EVENT_FEED_LINK_LABEL, eventFeedPath } from '@/lib/eventFeed';
import { DICTIONARY, Language } from '@/lib/i18n';
import { languageSwitchHref, localizedHref } from '@/lib/routes';

interface FooterProps {
  lang: Language;
}

/** Footer-only labels; the rest comes from the shared dictionary. */
const COPY: Record<
  Language,
  {
    explore: string;
    legal: string;
    language: string;
    guides: string;
    guidelines: string;
    childSafety: string;
    terms: string;
    accountDeletion: string;
  }
> = {
  fa: {
    explore: 'گشت‌وگذار',
    legal: 'قوانین و حساب',
    language: 'زبان',
    guides: 'راهنماها',
    guidelines: 'قواعد جامعه',
    childSafety: 'ایمنی کودکان',
    terms: 'شرایط استفاده',
    accountDeletion: 'حذف حساب',
  },
  sv: {
    explore: 'Utforska',
    legal: 'Villkor och konto',
    language: 'Språk',
    guides: 'Guider',
    guidelines: 'Gemenskapsregler',
    childSafety: 'Barnsäkerhet',
    terms: 'Användarvillkor',
    accountDeletion: 'Radera konto',
  },
  en: {
    explore: 'Explore',
    legal: 'Legal and account',
    language: 'Language',
    guides: 'Guides',
    guidelines: 'Community guidelines',
    childSafety: 'Child safety',
    terms: 'Terms of Service',
    accountDeletion: 'Delete account',
  },
};

const LANGUAGE_LINKS: { lang: Language; name: string }[] = [
  { lang: 'fa', name: 'فارسی' },
  { lang: 'sv', name: 'Svenska' },
  { lang: 'en', name: 'English' },
];

const LINK =
  'inline-block py-1.5 text-sm leading-7 text-ink/75 underline-offset-4 transition-colors hover:text-brand hover:underline sm:text-base';

function FooterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-sm font-extrabold text-ink sm:text-base">{title}</h2>
      <ul className="mt-1.5 sm:mt-3">
        {React.Children.map(children, (child) => (
          <li>{child}</li>
        ))}
      </ul>
    </div>
  );
}

export const Footer: React.FC<FooterProps> = ({ lang }) => {
  const pathname = usePathname() || localizedHref(lang, '/');
  const t = DICTIONARY[lang];
  const copy = COPY[lang];
  const link = (path: string, label: string) => (
    <Link href={localizedHref(lang, path)} className={LINK}>
      {label}
    </Link>
  );

  return (
    <footer className="w-full border-t border-line bg-paper-deep pt-10 sm:pt-16 lg:pt-20">
      <div className={`flex flex-col gap-3 sm:gap-6 lg:flex-row lg:items-center lg:justify-between ${LANDING_COLUMN}`}>
        <Link href={localizedHref(lang, '/')} className="inline-flex items-center gap-3 sm:gap-4 self-start">
          <BrandMark className="h-10 w-10 sm:h-14 sm:w-14 lg:h-20 lg:w-20" />
          <span className="display text-2xl text-ink sm:text-4xl lg:text-6xl">{t.appName}</span>
        </Link>
        <p className="text-[15px] leading-7 text-ink/75 sm:text-lg sm:leading-8 lg:text-xl">{t.tagline}</p>
      </div>

      <nav
        aria-label={t.footerNavigation}
        className={`mt-8 grid grid-cols-2 gap-x-6 gap-y-7 border-t border-line py-8 sm:mt-12 sm:gap-y-10 sm:py-12 lg:mt-16 lg:grid-cols-4 lg:py-14 ${LANDING_COLUMN}`}
      >
        <FooterGroup title={copy.explore}>
          {link('/events', t.events)}
          {link('/guides', copy.guides)}
          {link('/#how', t.howItWorks)}
          {link('/#faq', t.faq)}
          <a href={eventFeedPath(lang)} type="application/atom+xml" className={LINK}>
            {EVENT_FEED_LINK_LABEL[lang]}
          </a>
        </FooterGroup>
        <FooterGroup title={t.appName}>
          {link('/about', t.aboutUs)}
          {link('/contact', t.contact)}
          {link('/guidelines', copy.guidelines)}
          {link('/child-safety', copy.childSafety)}
        </FooterGroup>
        <FooterGroup title={copy.legal}>
          {link('/privacy', t.privacy)}
          {link('/terms', copy.terms)}
          {link('/account-deletion', copy.accountDeletion)}
        </FooterGroup>
        <FooterGroup title={copy.language}>
          {LANGUAGE_LINKS.map(({ lang: target, name }) => (
            <Link
              key={target}
              href={languageSwitchHref(pathname, target)}
              hrefLang={target}
              lang={target}
              aria-current={target === lang ? 'true' : undefined}
              className={`${LINK} aria-[current]:font-bold aria-[current]:text-brand`}
            >
              {name}
            </Link>
          ))}
        </FooterGroup>
      </nav>

      <nav
        aria-label={t.citiesNav}
        className={`grid grid-cols-2 gap-x-6 gap-y-1 border-t border-line py-5 sm:gap-y-4 sm:py-8 lg:grid-cols-4 lg:py-10 ${LANDING_COLUMN}`}
      >
        {CITY_HUBS.map((hub) => (
          <Link
            key={hub.slug}
            href={localizedHref(lang, cityHubPath(hub.slug))}
            className="justify-self-start py-1.5 text-lg font-extrabold text-ink underline-offset-8 transition-colors hover:text-brand hover:underline sm:py-0 sm:text-2xl lg:text-3xl"
          >
            {hub.city}
          </Link>
        ))}
      </nav>

      <div
        className={`flex flex-col gap-1 border-t border-line py-5 text-[13px] leading-7 text-ink/75 sm:flex-row sm:gap-2 sm:py-6 sm:text-sm sm:justify-between ${LANDING_COLUMN}`}
      >
        <p>{t.copyright}</p>
        <p>با هم · Tillsammans</p>
      </div>
    </footer>
  );
};
