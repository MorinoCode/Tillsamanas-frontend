import type { Metadata } from 'next';
import type { Language } from './i18n';
import { SHARE_IMAGE_URL } from './images';
import { SITE_URL } from './siteConfig';

/**
 * Metadata that every root layout needs. With one root layout per language the
 * base has to be reachable from each of them without repeating the copy.
 *
 * `metadataBase` is what turns the relative canonical/Open Graph paths into
 * absolute URLs; a production build without a real origin fails in
 * `lib/siteConfig` instead of shipping localhost links.
 */
export const SITE_BASE_METADATA = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'Tillsamanas',
  manifest: '/manifest.webmanifest',
  // Google's favicon guidance asks for a square icon that is a multiple of
  // 48px, so the vector mark ships next to raster sizes. The apple icon must
  // be an opaque-capable PNG; the SVG is not enough for iOS home screens.
  icons: {
    icon: [
      { url: '/assets/images/favicon.svg', type: 'image/svg+xml' },
      { url: '/assets/images/icons/icon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/assets/images/icons/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/assets/images/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [
      {
        url: '/assets/images/icons/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
} satisfies Metadata;

/** Open Graph locale code per page language. */
export const OG_LOCALE: Record<Language, string> = {
  fa: 'fa_IR',
  sv: 'sv_SE',
  en: 'en_US',
};

const ALL_LANGUAGES: readonly Language[] = ['fa', 'sv', 'en'];

export function alternateOgLocales(lang: Language): string[] {
  return ALL_LANGUAGES.filter((other) => other !== lang).map((other) => OG_LOCALE[other]);
}

/** Metadata for an unknown or hidden route: a dead end that must not be indexed. */
export const NOT_FOUND_METADATA: Metadata = {
  title: '404 | Tillsamanas',
  robots: { index: false, follow: false },
};

const SHARE_IMAGE_ALT: Record<Language, string> = {
  fa: 'تیل‌ساماناس — دورهمی و ایونت‌های ایرانیان سوئد',
  sv: 'Tillsamanas — iransk gemenskap och evenemang i Sverige',
  en: 'Tillsamanas — Iranian community and events in Sweden',
};

/**
 * The 1200×630 share image for one language, with the attributes social
 * crawlers read (width and height let them lay out the card before the image
 * loads). Each language has its own card: same brand mark and event photo, with
 * the headline and cities in that language.
 */
export function shareImage(lang: Language): {
  url: string;
  width: number;
  height: number;
  alt: string;
} {
  return {
    url: SHARE_IMAGE_URL[lang],
    width: 1200,
    height: 630,
    alt: SHARE_IMAGE_ALT[lang],
  };
}

/**
 * Open Graph and Twitter card block for an indexable subpage. Child metadata
 * replaces the parent's `openGraph` and `twitter` objects wholesale, so every
 * page repeats its own card here.
 */
export function shareCards(
  lang: Language,
  url: string,
  title: string,
  description: string,
  image: { url: string; width?: number; height?: number; type?: string; alt: string } =
    shareImage(lang)
): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      type: 'website',
      siteName: 'Tillsamanas',
      locale: OG_LOCALE[lang],
      alternateLocale: alternateOgLocales(lang),
      url,
      title,
      description,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

const LANDING_OG_TITLE: Record<Language, string> = {
  fa: 'تیل‌ساماناس | دورهمی ایرانی‌های سوئد (Tillsammans)',
  en: 'Tillsamanas — Iranian community in Sweden',
  sv: 'Tillsamanas — Iransk gemenskap i Sverige',
};

const LANDING_OG_DESCRIPTION: Record<Language, string> = {
  fa: 'پلتفرم جامعه و رویدادهای ایرانیان مقیم سوئد. آشنایی‌های واقعی و حضوری در استکهلم، یوتبوری، مالمو و سراسر سوئد.',
  en: 'Real gatherings and a warm community for Iranians living in Sweden. Events, fika and new friendships in Stockholm, Gothenburg, Malmö and beyond.',
  sv: 'Riktiga träffar och en varm gemenskap för iranier som bor i Sverige. Evenemang, fika och nya vänner i Stockholm, Göteborg, Malmö och hela landet.',
};

function landingShare(lang: Language): Pick<Metadata, 'openGraph' | 'twitter'> {
  const url = lang === 'fa' ? '/' : lang === 'sv' ? '/sv' : '/en';
  return {
    openGraph: {
      type: 'website',
      siteName: 'Tillsamanas',
      locale: OG_LOCALE[lang],
      alternateLocale: alternateOgLocales(lang),
      url,
      title: LANDING_OG_TITLE[lang],
      description: LANDING_OG_DESCRIPTION[lang],
      images: [shareImage(lang)],
    },
    twitter: {
      card: 'summary_large_image',
      title: LANDING_OG_TITLE[lang],
      description: LANDING_OG_DESCRIPTION[lang],
      images: [shareImage(lang)],
    },
  };
}

export const FA_LANDING_METADATA: Metadata = {
  ...SITE_BASE_METADATA,
  ...landingShare('fa'),
  title: 'تیل‌ساماناس (Tillsamanas) | دورهمی و ایونت‌های ایرانیان سوئد',
  description:
    'با ایرانی‌های نزدیکت در سوئد حضوری آشنا شو. به یک ایونت دعوت کن، یک فیکا (قهوه) پیشنهاد بده، یا دورهمی خودت رو بساز. فعال در استکهلم، یوتبوری، مالمو و سراسر سوئد.',
};

const PREFIXED_LANDING_METADATA: Record<'en' | 'sv', Metadata> = {
  en: {
    title: 'Tillsamanas — Iranian community & events in Sweden',
    description:
      'Meet Iranians in Sweden in real life. Join an event, suggest a fika, or host your own gathering in Stockholm, Gothenburg, Malmö and across Sweden.',
    ...landingShare('en'),
  },
  sv: {
    title: 'Tillsamanas — Iransk gemenskap & evenemang i Sverige',
    description:
      'Möt iranier i Sverige på riktigt. Gå med i ett evenemang, föreslå en fika eller arrangera din egen träff i Stockholm, Göteborg, Malmö och resten av Sverige.',
    ...landingShare('sv'),
  },
};

/** Landing metadata for a prefixed language (`/en`, `/sv`). */
export function prefixedLandingMetadata(lang: 'en' | 'sv'): Metadata {
  return { ...SITE_BASE_METADATA, ...PREFIXED_LANDING_METADATA[lang] };
}
