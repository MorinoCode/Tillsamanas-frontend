import type { Metadata } from 'next';
import '@/app/globals.css';
import { AppShell, fontPreloads } from '@/components/AppShell';
import { DOCUMENT_LANG } from '@/lib/i18n';
import { SITE_BASE_METADATA } from '@/lib/siteMetadata';
import { isPrefixedLocale } from '@/lib/routes';

export const revalidate = 60;

export const metadata: Metadata = SITE_BASE_METADATA;

/**
 * Root layout for `/en/...` and `/sv/...`.
 *
 * This is the one place that decides the document language for both prefixed
 * locales: `lang` and `dir` come from the URL segment, so the server sends
 * `lang="en" dir="ltr"` / `lang="sv" dir="ltr"` and nothing has to correct it
 * after hydration. An unsupported prefix (`/de/...`) falls back to Persian, so
 * its 404 is a Persian document rather than a mixed one.
 */
export default async function LocaleRootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const document_ = DOCUMENT_LANG[isPrefixedLocale(locale) ? locale : 'fa'];

  return (
    <html lang={document_.lang} dir={document_.dir}>
      <head>{fontPreloads()}</head>
      <AppShell lang={document_.lang}>{children}</AppShell>
    </html>
  );
}