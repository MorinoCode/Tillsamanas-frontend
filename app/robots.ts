import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteConfig';

/**
 * Member-only and auth screens carry `noindex, nofollow` in their own metadata
 * and are left out of the sitemap. They are deliberately NOT disallowed here:
 * Google can only obey a noindex directive after it crawls the page, and a
 * robots.txt block can still leave a URL indexed without a description. So
 * robots.txt keeps the whole site crawlable and lets the noindex tags do the
 * work.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
      },
    ],
    sitemap: new URL('/sitemap.xml', SITE_URL).toString(),
    host: new URL(SITE_URL).host,
  };
}
