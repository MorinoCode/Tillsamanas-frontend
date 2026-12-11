import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteConfig';
import { PREFIXED_LOCALES } from '@/lib/routes';

// Member-only screens: nothing to index, and crawling them only hits the auth
// gate. The pages also send `noindex`.
const PRIVATE_PATHS = ['/nearby', '/invites', '/chat', '/profile'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          ...PRIVATE_PATHS,
          ...PREFIXED_LOCALES.flatMap((locale) => PRIVATE_PATHS.map((path) => `/${locale}${path}`)),
          '/auth/',
          // Auth screens are localized too; `noindex` already covers them, this
          // keeps crawlers from requesting them at all.
          ...PREFIXED_LOCALES.map((locale) => `/${locale}/auth/`),
        ],
      },
    ],
    sitemap: new URL('/sitemap.xml', SITE_URL).toString(),
    host: SITE_URL,
  };
}
