'use client';

import React from 'react';
import Link from 'next/link';
import { DICTIONARY, Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import { BrandMark } from '@/components/ui/BrandMark';

interface FooterProps {
  lang: Language;
}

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
            <Link href={localizedHref(lang, '/#about')} className="transition hover:text-brand">
              {t.aboutUs}
            </Link>
            <Link href={localizedHref(lang, '/#how')} className="transition hover:text-brand">
              {t.howItWorks}
            </Link>
            <Link href={localizedHref(lang, '/#faq')} className="transition hover:text-brand">
              {t.faq}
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
            <Link href={localizedHref(lang, '/privacy')} className="transition hover:text-brand">
              {t.privacy}
            </Link>
            <Link href={localizedHref(lang, '/guidelines')} className="transition hover:text-brand">
              {lang === 'fa'
                ? 'قواعد جامعه'
                : lang === 'sv'
                  ? 'Gemenskapsregler'
                  : 'Community guidelines'}
            </Link>
          </nav>

          <div className="text-xs text-ink/65">
            <span className="stamp border-line text-ink/65">FA · SV · EN</span>
            <p className="mt-3 leading-6">{t.copyright}</p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink/65 sm:flex-row sm:items-center sm:justify-between">
          <span>Stockholm · Göteborg · Malmö · Uppsala</span>
          <span className="normal-case tracking-normal">با هم · Tillsammans</span>
        </div>
      </div>
    </footer>
  );
};
