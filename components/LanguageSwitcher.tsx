'use client';

import React from 'react';
import Link from 'next/link';
import { languageSwitchHref, LANGUAGES } from '@/lib/routes';

interface LanguageSwitcherProps {
  lang: 'fa' | 'sv' | 'en';
  t: (typeof import('@/lib/i18n').DICTIONARY)['fa'];
  pathname: string;
  search: string;
}

const LANGUAGE_LABEL: Record<string, string> = {
  fa: 'فارسی',
  sv: 'Svenska',
  en: 'English',
};

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  lang,
  t,
  pathname,
  search,
}) => (
  <nav
    aria-label={t.languageSwitcher}
    className="flex shrink-0 items-center gap-0.5 rounded-full border border-[#152420]/12 bg-white/50 p-1 text-[10px] backdrop-blur-sm"
  >
    {LANGUAGES.map((l) => (
      <Link
        key={l}
        href={languageSwitchHref(pathname, l, search)}
        hrefLang={l}
        lang={l}
        aria-current={lang === l ? 'true' : undefined}
        className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-full px-2 py-1 font-bold uppercase tracking-wide transition-colors duration-200 sm:min-h-9 sm:min-w-9 sm:px-2.5 ${
          lang === l
            ? 'bg-[#152420] text-[#ece0d8] shadow-sm'
            : 'text-[#152420]/70 hover:text-[#c8101a]'
        }`}
      >
        {l}
        <span className="sr-only">{` — ${LANGUAGE_LABEL[l]}`}</span>
      </Link>
    ))}
  </nav>
);
