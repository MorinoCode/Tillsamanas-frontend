import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteConfig';
import { sitemapEntries } from '@/lib/routes';

// Regenerated hourly; the content itself is ISR-cached for 60s.
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return sitemapEntries().map(({ path, priority }) => ({
    url: new URL(path, SITE_URL).toString(),
    lastModified,
    changeFrequency: priority > 0.5 ? ('daily' as const) : ('monthly' as const),
    priority,
  }));
}
