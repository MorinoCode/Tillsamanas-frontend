import type { Metadata } from 'next';
import '@/app/globals.css';
import { AppShell, fontPreloads } from '@/components/AppShell';
import { FA_LANDING_METADATA } from '@/lib/siteMetadata';

// ISR: the prerendered HTML is served from the cache and regenerated at most
// once a minute. Declared per root layout because each language has its own.
export const revalidate = 60;

export const metadata: Metadata = FA_LANDING_METADATA;

/**
 * Root layout for the unprefixed (Persian) routes.
 *
 * `<html lang dir>` is decided here, on the server — `/events` ships
 * `lang="fa" dir="rtl"` in the HTML itself. The prefixed languages have their
 * own root layout in `app/[locale]/layout.tsx`; that split is what makes the
 * document language correct without a client-side patch script.
 */
export default function PersianRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <head>{fontPreloads()}</head>
      <AppShell lang="fa">{children}</AppShell>
    </html>
  );
}