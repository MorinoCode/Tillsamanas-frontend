import type { Metadata } from 'next';
import { CITY_HUBS, cityHubPath, isCityHubPath } from './cities';
import { GUIDE_SLUGS, guidePath, isGuidePath } from './guides';
import type { Language } from './i18n';
import { shareCards } from './siteMetadata';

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

/** The screens that exist in all three languages. */
export const APP_ROUTES = [
  'events',
  'nearby',
  'my-events',
  'invites',
  'chat',
  'profile',
  'privacy',
  'terms',
  'child-safety',
  'account-deletion',
  'guidelines',
  'about',
  'contact',
] as const;
export type AppRoute = (typeof APP_ROUTES)[number];

export function isAppRoute(value: string | undefined): value is AppRoute {
  return !!value && (APP_ROUTES as readonly string[]).includes(value);
}

/** Unprefixed path of each screen in every language. */
export const ROUTE_PATH: Record<AppRoute, string> = {
  events: '/events',
  nearby: '/nearby',
  'my-events': '/my-events',
  invites: '/invites',
  chat: '/chat',
  profile: '/profile',
  privacy: '/privacy',
  terms: '/terms',
  'child-safety': '/child-safety',
  'account-deletion': '/account-deletion',
  guidelines: '/guidelines',
  about: '/about',
  contact: '/contact',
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

/** One unprefixed event detail page: `/events/<id>`. */
export function isEventPagePath(path: string): boolean {
  return /^\/events\/[^/]+$/.test(path);
}

/** Event ids are UUIDs or seeded slugs; anything else is never looked up. */
const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export function isSafeEventId(id: string): boolean {
  return EVENT_ID_PATTERN.test(id);
}

/**
 * Request header the middleware sets on event detail pages. The page decides
 * 200 or `notFound()`; if it calls `notFound()`, the locale `not-found.tsx`
 * boundary reads this header to show the 404 copy in the address's language.
 */
export const REQUEST_LOCALE_HEADER = 'x-tillsamanas-locale';

/**
 * The same screen in another language, for the language switcher. Event detail
 * pages keep the event id, so switching language stays on the same event.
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
  const known =
    isKnownScreenPath(path) || isEventPagePath(path) || isCityHubPath(path) || isGuidePath(path);
  const href = localizedHref(target, known ? path : '/');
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
  'my-events': {
    fa: {
      title: 'ایونت‌های من',
      description: 'ایونت‌هایی که می‌روید، میزبانشان هستید، در انتظار تأییدشان هستید یا ذخیره کرده‌اید.',
    },
    sv: {
      title: 'Mina evenemang',
      description: 'Evenemang du går på, är värd för, väntar på svar om eller har sparat.',
    },
    en: {
      title: 'My events',
      description: 'Events you are going to, hosting, waiting to join or have saved.',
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
  terms: {
    fa: {
      title: 'شرایط استفاده (EULA)',
      description:
        'شرایط استفاده از تیل‌ساماناس: شرط سنی ۱۶+، سیاست تحمل صفر در برابر سوءاستفاده، بررسی ۲۴ ساعته گزارش‌ها و قوانین دورهمی‌های حضوری.',
    },
    sv: {
      title: 'Användarvillkor (EULA)',
      description:
        'Användarvillkor för Tillsamanas: åldersgräns 16+, nolltolerans mot missbruk, granskning inom 24 timmar och regler för fysiska träffar.',
    },
    en: {
      title: 'Terms of Service (EULA)',
      description:
        'Tillsamanas Terms of Service: 16+ age requirement, zero tolerance for objectionable content and abuse, 24-hour moderation review, and in-person event rules.',
    },
  },
  'child-safety': {
    fa: {
      title: 'استانداردهای ایمنی کودکان (CSAE)',
      description:
        'سیاست تحمل صفر تیل‌ساماناس در برابر سوءاستفاده از کودکان (CSAE/CSAM)، محدودیت سنی ۱۶+، گزارش درون‌برنامه‌ای و تماس فوری با تیم ایمنی.',
    },
    sv: {
      title: 'Barnsäkerhetsstandarder (CSAE)',
      description:
        'Tillsamanas nolltolerans mot sexuella övergrepp och exploatering av barn (CSAE/CSAM), åldersgräns 16+, anmälan i appen och kontaktpunkt för barnsäkerhet.',
    },
    en: {
      title: 'Child Safety Standards (CSAE)',
      description:
        'Tillsamanas zero-tolerance policy against Child Sexual Abuse and Exploitation (CSAE/CSAM), 16+ enforcement, in-app reporting, and safety contact.',
    },
  },
  'account-deletion': {
    fa: {
      title: 'حذف حساب کاربری',
      description:
        'روش حذف حساب تیل‌ساماناس از داخل اپ یا با درخواست وب از ایمیل ثبت‌شده به safety@tillsamanas.se؛ چه داده‌ای پاک می‌شود و چه چیزی می‌ماند.',
    },
    sv: {
      title: 'Radera konto och uppgifter',
      description:
        'Radera ditt konto på Tillsamanas i appen eller via en webbförfrågan från din registrerade e-post till safety@tillsamanas.se. Se vad som raderas och sparas.',
    },
    en: {
      title: 'Delete your account',
      description:
        'Delete your Tillsamanas account in the app or by a web request from your registered email to safety@tillsamanas.se. See what is erased and what remains.',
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
  about: {
    fa: {
      title: 'دربارهٔ ما، ایمنی و بازبینی ایونت‌ها',
      description:
        'تیل‌ساماناس را چه کسی می‌گرداند، تیم ایمنی چطور گزارش‌ها و تعلیق‌ها را بررسی می‌کند و ایونت‌ها پیش از انتشار و بعد از گزارش چه قواعدی دارند.',
    },
    sv: {
      title: 'Om oss, säkerhet och granskning av evenemang',
      description:
        'Vilka som driver Tillsamanas, hur säkerhetsteamet hanterar anmälningar och avstängningar och vilka regler som gäller för evenemang.',
    },
    en: {
      title: 'About us, safety and how events are reviewed',
      description:
        'Who runs Tillsamanas, how the safety team handles reports and suspensions, and which rules every event follows before and after it is reported.',
    },
  },
  contact: {
    fa: {
      title: 'ارتباط با تیم ایمنی تیل‌ساماناس',
      description:
        'راه‌های تماس با تیم تیل‌ساماناس: ایمیل ایمنی safety@tillsamanas.se، گزارش پروفایل، پیام یا ایونت در اپ، درخواست بازبینی میزبان و اعتراض به تعلیق حساب.',
    },
    sv: {
      title: 'Kontakta oss och säkerhetsteamet',
      description:
        'Så når du Tillsamanas säkerhetsteam: e-post till safety@tillsamanas.se, anmälan i appen för profil, meddelande eller evenemang, värdgranskning och överklagan.',
    },
    en: {
      title: 'Contact Tillsamanas and the safety team',
      description:
        'How to reach the Tillsamanas safety team: email safety@tillsamanas.se, report a profile, message or event in the app, request a host review or appeal a suspension.',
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

/**
 * Screens kept out of search engines: they only render for a signed-in member,
 * except `nearby`, whose guest cards show real members and must not be indexed.
 */
const PRIVATE_ROUTES: ReadonlySet<AppRoute> = new Set<AppRoute>([
  'nearby',
  'my-events',
  'invites',
  'chat',
  'profile',
]);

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
    // These screens hold member data or an auth gate, never public content.
    ...(PRIVATE_ROUTES.has(route) ? { robots: { index: false, follow: false } } : {}),
    alternates: alternatesFor(path, lang),
    ...shareCards(lang, canonical, title, copy.description),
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
    { route: 'about', priority: 0.5 },
    { route: 'contact', priority: 0.4 },
    { route: 'privacy', priority: 0.3 },
    { route: 'terms', priority: 0.3 },
    { route: 'child-safety', priority: 0.3 },
    { route: 'account-deletion', priority: 0.3 },
    { route: 'guidelines', priority: 0.3 },
  ];

  return LANGUAGES.flatMap((lang) => [
    ...publicRoutes.map(({ route, priority }) => ({
      path: localizedHref(lang, route ? ROUTE_PATH[route] : '/'),
      priority,
    })),
    { path: localizedHref(lang, '/guides'), priority: 0.5 },
    ...GUIDE_SLUGS.map((slug) => ({
      path: localizedHref(lang, guidePath(slug)),
      priority: 0.5,
    })),
    ...CITY_HUBS.map((hub) => ({
      path: localizedHref(lang, cityHubPath(hub.slug)),
      priority: 0.6,
    })),
  ]);
}
