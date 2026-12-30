import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { LandingClient } from '@/components/app/LandingClient';
import { JsonLd } from '@/components/JsonLd';
import { getHomeCards, getHomeMembers } from '@/lib/serverApi';
import { siteGraph } from '@/lib/structuredData';
import { landingAlternates, isPrefixedLocale, PREFIXED_LOCALES } from '@/lib/routes';
import { prefixedLandingMetadata } from '@/lib/siteMetadata';


export function generateStaticParams() {
  return PREFIXED_LOCALES.map((locale) => ({ locale }));
}

// An unsupported prefix (`/de`) is a 404, answered by `middleware.ts` with the
// localized document rather than Next's language-less error page.
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const lang = isPrefixedLocale(locale) ? locale : 'en';
  return { ...prefixedLandingMetadata(lang), alternates: landingAlternates(lang) };
}

export default async function LocaleLandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isPrefixedLocale(locale)) notFound();
  const [cards, members] = await Promise.all([getHomeCards(), getHomeMembers()]);

  return (
    <>
      <link
        rel="preload"
        as="image"
        href="/assets/hero/frame-0.webp"
        type="image/webp"
        fetchPriority="high"
      />
      <JsonLd data={siteGraph(locale)} />
      <LandingClient lang={locale} cards={cards} members={members} />
    </>
  );
}
