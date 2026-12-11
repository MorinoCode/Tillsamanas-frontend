import type { Metadata } from 'next';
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
  icons: {
    icon: '/assets/images/favicon.svg',
    apple: '/assets/images/favicon.svg',
  },
} satisfies Metadata;

export const FA_LANDING_METADATA: Metadata = {
  ...SITE_BASE_METADATA,
  title: 'تیل‌ساماناس | Tillsamanas - پلتفرم دورهمی و ایونت‌های ایرانی‌های سوئد',
  description:
    'با ایرانی‌های نزدیکت در سوئد حضوری آشنا شو. به یک ایونت دعوت کن، یک فیکا (قهوه) پیشنهاد بده، یا دورهمی خودت رو بساز. فعال در استکهلم، یوتبوری، مالمو و سراسر سوئد.',
  openGraph: {
    type: 'website',
    siteName: 'Tillsamanas',
    locale: 'fa_IR',
    title: 'تیل‌ساماناس | دورهمی ایرانی‌های سوئد (Tillsammans)',
    description:
      'پلتفرم جامعه و رویدادهای ایرانیان مقیم سوئد. آشنایی‌های واقعی و حضوری در استکهلم، یوتبوری، مالمو و سراسر سوئد.',
    images: ['/assets/images/og/tillsamanas-og.jpg'],
  },
  twitter: {
    card: 'summary',
    title: 'تیل‌ساماناس | دورهمی ایرانی‌های سوئد (Tillsammans)',
    description:
      'پلتفرم جامعه و رویدادهای ایرانیان مقیم سوئد. آشنایی‌های واقعی و حضوری در استکهلم، یوتبوری، مالمو و سراسر سوئد.',
    images: ['/assets/images/og/tillsamanas-og.jpg'],
  },
};

const PREFIXED_LANDING_METADATA: Record<'en' | 'sv', Metadata> = {
  en: {
    title: 'Tillsamanas — Iranian community & events in Sweden',
    description:
      'Meet Iranians in Sweden in real life. Join an event, suggest a fika, or host your own gathering in Stockholm, Gothenburg, Malmö and across Sweden.',
    openGraph: {
      type: 'website',
      siteName: 'Tillsamanas',
      locale: 'en_US',
      title: 'Tillsamanas — Iranian community in Sweden',
      description:
        'Real gatherings and a warm community for Iranians living in Sweden. Events, fika and new friendships in Stockholm, Gothenburg, Malmö and beyond.',
      images: ['/assets/images/og/tillsamanas-og.jpg'],
    },
    twitter: {
      card: 'summary',
      title: 'Tillsamanas — Iranian community in Sweden',
      description: 'Real gatherings and a warm community for Iranians living in Sweden.',
      images: ['/assets/images/og/tillsamanas-og.jpg'],
    },
  },
  sv: {
    title: 'Tillsamanas — Iransk gemenskap & evenemang i Sverige',
    description:
      'Möt iranier i Sverige på riktigt. Gå med i ett evenemang, föreslå en fika eller arrangera din egen träff i Stockholm, Göteborg, Malmö och resten av Sverige.',
    openGraph: {
      type: 'website',
      siteName: 'Tillsamanas',
      locale: 'sv_SE',
      title: 'Tillsamanas — Iransk gemenskap i Sverige',
      description:
        'Riktiga träffar och en varm gemenskap för iranier som bor i Sverige. Evenemang, fika och nya vänner i Stockholm, Göteborg, Malmö och hela landet.',
      images: ['/assets/images/og/tillsamanas-og.jpg'],
    },
    twitter: {
      card: 'summary',
      title: 'Tillsamanas — Iransk gemenskap i Sverige',
      description: 'Riktiga träffar och en varm gemenskap för iranier som bor i Sverige.',
      images: ['/assets/images/og/tillsamanas-og.jpg'],
    },
  },
};

/** Landing metadata for a prefixed language (`/en`, `/sv`). */
export function prefixedLandingMetadata(lang: 'en' | 'sv'): Metadata {
  return { ...SITE_BASE_METADATA, ...PREFIXED_LANDING_METADATA[lang] };
}
