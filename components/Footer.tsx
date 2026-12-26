'use client';

import React from 'react';
import Link from 'next/link';
import { DICTIONARY, Language } from '@/lib/i18n';
import { CITY_HUBS, cityHubPath } from '@/lib/cities';
import { EVENT_FEED_LINK_LABEL, eventFeedPath } from '@/lib/eventFeed';
import { localizedHref } from '@/lib/routes';
import { BrandMark } from '@/components/ui/BrandMark';

interface FooterProps {
  lang: Language;
}

/** Footer link label for the guides index, one word per language. */
const GUIDES_LABEL: Record<Language, string> = {
  fa: 'راهنماها',
  sv: 'Guider',
  en: 'Guides',
};

/** Footer link label for the public account-deletion page. */
const ACCOUNT_DELETION_LABEL: Record<Language, string> = {
  fa: 'حذف حساب',
  sv: 'Radera konto',
  en: 'Delete account',
};

export const Footer: React.FC<FooterProps> = ({ lang }) => {
  const t = DICTIONARY[lang];

  return (
    <footer className="w-full border-t border-line bg-paper-deep">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs">
            <Link
              href={localizedHref(lang, '/')}
              className="inline-flex items-center gap-2.5"
            >
              <BrandMark className="h-9 w-9" />
              <span className="flex flex-col leading-none">
                <span className="text-[15px] font-extrabold tracking-tight text-ink">{t.appName}</span>
                <span className="mt-1.5 text-[8px] font-bold uppercase tracking-[0.26em] text-ink/70">
                  Tillsammans · SE
                </span>
              </span>
            </Link>
            <p className="mt-4 text-xs leading-6 text-ink/70">{t.tagline}</p>
          </div>

          <nav
            aria-label={t.footerNavigation}
            className="grid grid-cols-2 gap-x-10 gap-y-3 text-xs font-semibold text-ink/70 sm:grid-cols-3"
          >
            <Link href={localizedHref(lang, '/about')} className="transition hover:text-brand">
              {t.aboutUs}
            </Link>
            <Link href={localizedHref(lang, '/guides')} className="transition hover:text-brand">
              {GUIDES_LABEL[lang]}
            </Link>
            <Link href={localizedHref(lang, '/#how')} className="transition hover:text-brand">
              {t.howItWorks}
            </Link>
            <Link href={localizedHref(lang, '/#faq')} className="transition hover:text-brand">
              {t.faq}
            </Link>
            <Link href={localizedHref('fa', '/')} hrefLang="fa" lang="fa" className="transition hover:text-brand">
              فارسی
            </Link>
            <Link href={localizedHref('sv', '/')} hrefLang="sv" lang="sv" className="transition hover:text-brand">
              Svenska
            </Link>
            <Link href={localizedHref('en', '/')} hrefLang="en" lang="en" className="transition hover:text-brand">
              English
            </Link>
            <Link href={localizedHref(lang, '/events')} className="transition hover:text-brand">
              {t.events}
            </Link>
            <Link href={localizedHref(lang, '/contact')} className="transition hover:text-brand">
              {t.contact}
            </Link>
            <Link href={localizedHref(lang, '/privacy')} className="transition hover:text-brand">
              {t.privacy}
            </Link>
            <Link href={localizedHref(lang, '/terms')} className="transition hover:text-brand">
              {lang === 'fa'
                ? 'شرایط استفاده'
                : lang === 'sv'
                  ? 'Användarvillkor'
                  : 'Terms of Service'}
            </Link>
            <Link href={localizedHref(lang, '/child-safety')} className="transition hover:text-brand">
              {lang === 'fa'
                ? 'ایمنی کودکان'
                : lang === 'sv'
                  ? 'Barnsäkerhet'
                  : 'Child safety'}
            </Link>
            <Link
              href={localizedHref(lang, '/account-deletion')}
              className="transition hover:text-brand"
            >
              {ACCOUNT_DELETION_LABEL[lang]}
            </Link>
            <Link href={localizedHref(lang, '/guidelines')} className="transition hover:text-brand">
              {lang === 'fa'
                ? 'قواعد جامعه'
                : lang === 'sv'
                  ? 'Gemenskapsregler'
                  : 'Community guidelines'}
            </Link>
            <a
              href={eventFeedPath(lang)}
              type="application/atom+xml"
              className="transition hover:text-brand"
            >
              {EVENT_FEED_LINK_LABEL[lang]}
            </a>
          </nav>

          <div className="text-xs text-ink/65">
            <span className="stamp border-line text-ink/65">FA · SV · EN</span>
            <p className="mt-3 leading-6">{t.copyright}</p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink/65 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label={t.citiesNav} className="flex flex-wrap gap-x-4 gap-y-1">
            {CITY_HUBS.map((hub) => (
              <Link
                key={hub.slug}
                href={localizedHref(lang, cityHubPath(hub.slug))}
                className="transition hover:text-brand"
              >
                {hub.city}
              </Link>
            ))}
          </nav>
          <span className="normal-case tracking-normal">با هم · Tillsammans</span>
        </div>
      </div>
    </footer>
  );
};
