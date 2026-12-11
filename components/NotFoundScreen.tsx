import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarDays, Home, MapPin } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { localizedHref } from '@/lib/routes';
import { DOCUMENT_LANG } from '@/lib/i18n';
import type { Language } from '@/lib/i18n';

/** Both locale 404 documents share this; they are a dead end, never indexed. */
export const NOT_FOUND_METADATA: Metadata = {
  title: '404 | Tillsamanas',
  robots: { index: false, follow: false },
};

const COPY: Record<Language, {
  eyebrow: string;
  title: string;
  body: string;
  home: string;
  events: string;
}> = {
  fa: {
    eyebrow: '۴۰۴ · صفحه پیدا نشد',
    title: 'این صفحه در تقویم ما نیست',
    body: 'آدرسی که دنبالش بودی عوض شده یا هیچ‌وقت وجود نداشته. بیا برگردیم به دورهمی‌ها و آدم‌های نزدیکت.',
    home: 'بازگشت به خانه',
    events: 'دیدن ایونت‌ها',
  },
  sv: {
    eyebrow: '404 · Sidan hittades inte',
    title: 'Den här sidan finns inte i vår kalender',
    body: 'Adressen du letade efter har ändrats eller har aldrig funnits. Låt oss gå tillbaka till träffarna och människorna nära dig.',
    home: 'Till startsidan',
    events: 'Se evenemang',
  },
  en: {
    eyebrow: '404 · Page not found',
    title: 'This page is not on our calendar',
    body: 'The address you were looking for has changed or never existed. Let’s get back to the gatherings and the people near you.',
    home: 'Back home',
    events: 'Browse events',
  },
};

/**
 * The body of the 404 page. It renders inside a language root layout, so the
 * document already has the right `lang`/`dir`; only the copy is chosen here.
 */
export function NotFoundScreen({ lang }: { lang: Language }) {
  const copy = COPY[lang];
  const isRtl = DOCUMENT_LANG[lang].dir === 'rtl';
  const Arrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div className="relative isolate flex min-h-[78vh] flex-col items-center justify-center overflow-hidden px-4 py-20 text-center">
      <div className="tile-field pointer-events-none absolute inset-0 -z-10" />

      <BrandMark className="h-14 w-14" />

      <span className="eyebrow mt-8">
        <MapPin className="h-3.5 w-3.5 text-saffron-ink" aria-hidden="true" />
        <span>{copy.eyebrow}</span>
      </span>

      <h1 className="display mt-3 max-w-2xl text-4xl leading-[1.25] text-ink sm:text-6xl">
        {copy.title}
      </h1>

      <p className="mt-4 max-w-md text-sm leading-7 text-ink/70">{copy.body}</p>

      <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <Link href={localizedHref(lang, '/')} className="btn-primary justify-center">
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>{copy.home}</span>
        </Link>
        <Link href={localizedHref(lang, '/events')} className="btn-ghost justify-center">
          <CalendarDays className="h-4 w-4 text-brand" aria-hidden="true" />
          <span>{copy.events}</span>
          <Arrow className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <span className="stamp mt-10 border-line text-ink/65">
        {lang === 'fa'
          ? 'تیل‌ساماناس · صفحه پیدا نشد'
          : lang === 'sv'
            ? 'Tillsamanas · Sidan hittades inte'
            : 'Tillsamanas · Page not found'}
      </span>
    </div>
  );
}