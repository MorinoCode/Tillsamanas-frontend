import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GuidePageView } from '@/components/info/GuidePageView';
import { guideMetadata } from '@/lib/guidePages';
import { isGuideSlug } from '@/lib/guides';
import { isPrefixedLocale } from '@/lib/routes';
import { NOT_FOUND_METADATA } from '@/lib/siteMetadata';

interface LocaleGuidePageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: LocaleGuidePageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isPrefixedLocale(locale) || !isGuideSlug(slug)) return NOT_FOUND_METADATA;
  return guideMetadata(slug, locale);
}

export default async function LocalizedGuidePage({ params }: LocaleGuidePageProps) {
  const { locale, slug } = await params;
  if (!isPrefixedLocale(locale) || !isGuideSlug(slug)) return notFound();
  return <GuidePageView slug={slug} lang={locale} />;
}
