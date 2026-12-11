import type { Metadata } from 'next';
import type { Language } from './i18n';

/**
 * URL model
 * ---------
 * Persian is the default locale and stays unprefixed (`/events`). Swedish and
 * English are prefixed (`/sv/events`, `/en/events`). Every screen therefore has
 * one shareable, indexable address per language, and the language switcher is a
 * real navigation instead of client-only state that a reload forgets.
 */

export const LANGUAGES: Language[] = ['fa', 'sv', 'en'];

/** Locales that own a URL prefix. */
export const PREFIXED_LOCALES = ['sv', 'en'] as const;
export type PrefixedLocale = (typeof PREFIXED_LOCALES)[number];

export function isPrefixedLocale(value: string | undefined): value is PrefixedLocale {
  return value === 'sv' || value === 'en';
}

export function isLanguage(value: string | undefined): value is Language {
  return value === 'fa' || value === 'sv' || value === 'en';
}

/** The in-app screens that exist in all three languages. */
export const APP_ROUTES = ['events', 'nearby', 'invites', 'chat', 'profile', 'privacy', 'guidelines'] as const;
export type AppRoute = (typeof APP_ROUTES)[number];

export function isAppRoute(value: string | undefined): value is AppRoute {
  return !!value && (APP_ROUTES as readonly string[]).includes(value);
}

const ROUTE_PATH: Record<AppRoute, string> = {
  events: '/events',
  nearby: '/nearby',
  invites: '/invites',
  chat: '/chat',
  profile: '/profile',
  privacy: '/privacy',
  guidelines: '/guidelines',
};

/**
 * `localizedHref('en', '/events')` -> `/en/events`
 * `localizedHref('fa', '/events')` -> `/events`
 * Hashes survive: `localizedHref('sv', '/#about')` -> `/sv#about`
 */
export function localizedHref(lang: Language, path: string): string {
  const hashIndex = path.indexOf('#');
  const hash = hashIndex === -1 ? '' : path.slice(hashIndex);
  const pathname = hashIndex === -1 ? path : path.slice(0, hashIndex);

  const base = lang === 'fa' ? '' : `/${lang}`;
  const clean = pathname === '/' || pathname === '' ? '' : pathname;
  const href = `${base}${clean}` || '/';

  return `${href}${hash}`;
}

/**
 * The language a pathname is served in. Any unprefixed route is Persian, which
 * is what makes `/events` and `/en/events` two stable, separately indexable
 * URLs rather than one URL whose language depends on localStorage.
 */
export function localeFromPathname(pathname: string | null | undefined): Language {
  const firstSegment = (pathname || '/').split('/')[1] || '';
  return isPrefixedLocale(firstSegment) ? firstSegment : 'fa';
}

/** `/en/events` -> `/events`; `/sv` -> `/`; `/events` -> `/events`. */
export function pathWithoutLocale(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean);
  if (isPrefixedLocale(segments[0])) segments.shift();
  return segments.length ? `/${segments.join('/')}` : '/';
}

/**
 * Canonical URL plus the full hreflang set for one path. Every localized
 * screen, auth screen and landing goes through this, so the alternates can
 * never drift apart between them.
 */
export function alternatesFor(
  path: string,
  lang: Language
): NonNullable<Metadata['alternates']> {
  return {
    canonical: localizedHref(lang, path),
    languages: {
      fa: localizedHref('fa', path),
      sv: localizedHref('sv', path),
      en: localizedHref('en', path),
      'x-default': localizedHref('fa', path),
    },
  };
}

/** Paths that exist in every language: the app screens and the auth screens. */
export function isKnownScreenPath(path: string): boolean {
  return path === '/' || Object.values(ROUTE_PATH).includes(path) || AUTH_ROUTE_PATHS.includes(path);
}

/**
 * The same screen in another language, for the language switcher.
 *
 * On a 404 the current path is not a screen at all, so switching would point at
 * another 404 (and Next prefetches it). Unknown paths therefore fall back to the
 * landing page of the target language.
 */
export function languageSwitchHref(
  pathname: string,
  target: Language,
  search = ''
): string {
  const path = pathWithoutLocale(pathname);
  const href = localizedHref(target, isKnownScreenPath(path) ? path : '/');
  if (!search) return href;
  // A reset/verify token or a login redirect must survive the language switch.
  return `${href}${search.startsWith('?') ? search : `?${search}`}`;
}

interface Copy {
  title: string;
  description: string;
}

const ROUTE_META: Record<AppRoute, Record<Language, Copy>> = {
  events: {
    fa: {
      title: 'ایونت‌های ایرانیان سوئد',
      description:
        'فهرست رویدادهای جامعه ایرانیان سوئد: فیکا، شب شعر، کنسرت، بازی و پیاده‌روی در استکهلم، یوتبوری، مالمو و سراسر سوئد.',
    },
    sv: {
      title: 'Iranska evenemang i Sverige',
      description:
        'Evenemang för den iranska gemenskapen i Sverige: fika, poesikvällar, konserter och vandringar i Stockholm, Göteborg, Malmö och hela landet.',
    },
    en: {
      title: 'Iranian events in Sweden',
      description:
        'Events for the Iranian community in Sweden: fika, poetry nights, concerts and walks in Stockholm, Gothenburg, Malmö and across the country.',
    },
  },
  nearby: {
    fa: {
      title: 'ایرانی‌های نزدیک شما',
      description:
        'ایرانی‌های مقیم نزدیک خود در سوئد را پیدا کنید و آن‌ها را به یک ایونت یا فیکا دعوت کنید. گفت‌وگو فقط پس از پذیرش دعوت باز می‌شود.',
    },
    sv: {
      title: 'Iranier nära dig',
      description:
        'Hitta iranier i närheten i Sverige och bjud in till ett evenemang eller en fika. Chatten öppnas först när inbjudan accepteras.',
    },
    en: {
      title: 'Iranians near you',
      description:
        'Find Iranians living near you in Sweden and invite them to an event or a fika. Chat unlocks only after an invite is accepted.',
    },
  },
  invites: {
    fa: {
      title: 'دعوت‌نامه‌ها',
      description: 'دعوت‌های دریافتی و ارسالی به ایونت‌ها و پیشنهادهای فیکا را مدیریت کنید.',
    },
    sv: {
      title: 'Inbjudningar',
      description: 'Hantera inbjudningar till evenemang och fikaförslag som du fått eller skickat.',
    },
    en: {
      title: 'Invitations',
      description: 'Manage the event invitations and fika plans you received or sent.',
    },
  },
  chat: {
    fa: {
      title: 'پیام‌ها',
      description: 'گفت‌وگوهای مستقیم و امن، فقط پس از پذیرش دعوت‌نامه.',
    },
    sv: {
      title: 'Meddelanden',
      description: 'Säkra direktmeddelanden, upplåsta först när en inbjudan har accepterats.',
    },
    en: {
      title: 'Messages',
      description: 'Private, gated conversations that unlock once an invitation is accepted.',
    },
  },
  profile: {
    fa: {
      title: 'پروفایل من',
      description: 'پروفایل، علایق، حالت خصوصی و تنظیمات میزبانی خود را مدیریت کنید.',
    },
    sv: {
      title: 'Min profil',
      description: 'Hantera din profil, dina intressen, privat läge och värdinställningar.',
    },
    en: {
      title: 'My profile',
      description: 'Manage your profile, interests, private mode and hosting settings.',
    },
  },
  privacy: {
    fa: {
      title: 'حریم خصوصی و داده‌ها',
      description:
        'چه داده‌ای جمع می‌کنیم، چرا جمع می‌کنیم، چه کسی آن را می‌بیند و چگونه می‌توانید آن را حذف کنید.',
    },
    sv: {
      title: 'Integritet och data',
      description:
        'Vilka uppgifter vi samlar in, varför, vem som ser dem och hur du tar bort dem.',
    },
    en: {
      title: 'Privacy and data',
      description:
        'What we collect, why we collect it, who can see it, and how you can remove it.',
    },
  },
  guidelines: {
    fa: {
      title: 'قواعد جامعه',
      description: 'قواعد احترام، ایمنی دیدار، حریم خصوصی و گزارش تخلف در تیل‌ساماناس.',
    },
    sv: {
      title: 'Gemenskapsregler',
      description: 'Regler för respekt, säkerhet vid möten, integritet och anmälan hos Tillsamanas.',
    },
    en: {
      title: 'Community guidelines',
      description: 'Rules for respect, meetup safety, privacy and reporting at Tillsamanas.',
    },
  },
};

/**
 * Sign-in and sign-up follow the same URL model as the app screens.
 *
 * They have two path segments (`/auth/login`) instead of one, so they are not
 * part of APP_ROUTES, but a guest redirected to sign in from `/sv/nearby` must
 * still land on a Swedish address — otherwise the language switcher's link is a
 * 404 and the last step before joining silently drops the chosen language.
 */
export const AUTH_ROUTES = ['login', 'register', 'forgot', 'reset', 'verify', 'email-change'] as const;
export type AuthRoute = (typeof AUTH_ROUTES)[number];

const AUTH_ROUTE_PATHS = AUTH_ROUTES.map((route) => `/auth/${route}`);

export function isAuthRoute(value: string | undefined): value is AuthRoute {
  return (
    value === 'login' ||
    value === 'register' ||
    value === 'forgot' ||
    value === 'reset' ||
    value === 'verify' ||
    value === 'email-change'
  );
}

/** `authHref('sv', 'login')` -> `/sv/auth/login` */
export function authHref(lang: Language, route: AuthRoute): string {
  return localizedHref(lang, `/auth/${route}`);
}

const AUTH_META: Record<AuthRoute, Record<Language, Copy>> = {
  login: {
    fa: { title: 'ورود', description: 'ورود به حساب تیل‌ساماناس.' },
    sv: { title: 'Logga in', description: 'Logga in på ditt Tillsamanas-konto.' },
    en: { title: 'Sign in', description: 'Sign in to your Tillsamanas account.' },
  },
  register: {
    fa: { title: 'ثبت‌نام', description: 'ساخت حساب تازه در تیل‌ساماناس.' },
    sv: { title: 'Skapa konto', description: 'Skapa ett nytt konto på Tillsamanas.' },
    en: { title: 'Create account', description: 'Create a new Tillsamanas account.' },
  },
  forgot: {
    fa: { title: 'بازیابی رمز', description: 'درخواست لینک بازیابی رمز عبور.' },
    sv: { title: 'Återställ lösenord', description: 'Begär en länk för att återställa lösenordet.' },
    en: { title: 'Reset password', description: 'Request a password reset link.' },
  },
  reset: {
    fa: { title: 'رمز تازه', description: 'انتخاب رمز عبور تازه با لینک ایمیل‌شده.' },
    sv: { title: 'Nytt lösenord', description: 'Välj ett nytt lösenord med länken från mejlet.' },
    en: { title: 'New password', description: 'Choose a new password using the emailed link.' },
  },
  verify: {
    fa: { title: 'تأیید ایمیل', description: 'تأیید آدرس ایمیل حساب تیل‌ساماناس.' },
    sv: { title: 'Bekräfta e-post', description: 'Bekräfta e-postadressen för ditt Tillsamanas-konto.' },
    en: { title: 'Verify email', description: 'Confirm the email address of your Tillsamanas account.' },
  },
  'email-change': {
    fa: { title: 'تأیید تغییر ایمیل', description: 'تأیید یک طرف تغییر دوطرفهٔ ایمیل حساب.' },
    sv: { title: 'Bekräfta e-postbyte', description: 'Bekräfta en sida av kontots tvåsidiga e-postbyte.' },
    en: { title: 'Confirm email change', description: 'Confirm one side of the account two-sided email change.' },
  },
};

/** Auth screens are never indexed, but they do carry a canonical + alternates. */
export function authMetadata(route: AuthRoute, lang: Language): Metadata {
  const copy = AUTH_META[route][lang];
  const path = `/auth/${route}`;

  return {
    title: `${copy.title} | Tillsamanas`,
    description: copy.description,
    robots: { index: false, follow: false },
    alternates: alternatesFor(path, lang),
  };
}

/** Screens that only render for a signed-in member. */
const PRIVATE_ROUTES: ReadonlySet<AppRoute> = new Set<AppRoute>([
  'nearby',
  'invites',
  'chat',
  'profile',
]);

const OG_LOCALE: Record<Language, string> = {
  fa: 'fa_IR',
  sv: 'sv_SE',
  en: 'en_US',
};

/**
 * Canonical + hreflang for one screen. Search engines get one canonical URL per
 * language and the full set of alternates, so `/events` and `/en/events` are
 * never treated as duplicate content.
 */
export function appRouteMetadata(route: AppRoute, lang: Language): Metadata {
  const copy = ROUTE_META[route][lang];
  const path = ROUTE_PATH[route];
  const canonical = localizedHref(lang, path);
  const title = `${copy.title} | Tillsamanas`;

  return {
    title,
    description: copy.description,
    // A member-only screen behind an auth gate has nothing to index; keeping it
    // out of the index also avoids crawlers hitting the login redirect.
    ...(PRIVATE_ROUTES.has(route) ? { robots: { index: false, follow: false } } : {}),
    alternates: alternatesFor(path, lang),
    openGraph: {
      type: 'website',
      siteName: 'Tillsamanas',
      locale: OG_LOCALE[lang],
      title,
      description: copy.description,
      url: canonical,
      // Child metadata replaces the parent's `openGraph` object wholesale, so
      // the share image has to be repeated here or these pages lose it.
      images: ['/assets/images/og/tillsamanas-og.jpg'],
    },
  };
}

/** Landing-page alternates, shared by `/`, `/en` and `/sv`. */
export function landingAlternates(lang: Language): NonNullable<Metadata['alternates']> {
  return alternatesFor('/', lang);
}

/** Public, indexable localized URLs for `app/sitemap.ts`. */
export function sitemapEntries(): Array<{ path: string; priority: number }> {
  const publicRoutes: Array<{ route: AppRoute | null; priority: number }> = [
    { route: null, priority: 1 },
    { route: 'events', priority: 0.8 },
    { route: 'privacy', priority: 0.3 },
    { route: 'guidelines', priority: 0.3 },
  ];

  return LANGUAGES.flatMap((lang) =>
    publicRoutes.map(({ route, priority }) => ({
      path: localizedHref(lang, route ? ROUTE_PATH[route] : '/'),
      priority,
    }))
  );
}
