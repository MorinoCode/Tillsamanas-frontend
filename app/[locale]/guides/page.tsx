import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GuidesIndexPage } from '@/components/info/GuidesIndexPage';
import { guidesIndexMetadata } from '@/lib/guidePages';
import { isPrefixedLocale } from '@/lib/routes';
import { NOT_FOUND_METADATA } from '@/lib/siteMetadata';

interface LocaleGuidesPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: LocaleGuidesPageProps): Promise<Metadata> {
  const { locale } = await params;
  return isPrefixedLocale(locale) ? guidesIndexMetadata(locale) : NOT_FOUND_METADATA;
}

export default async function LocalizedGuidesPage({ params }: LocaleGuidesPageProps) {
  const { locale } = await params;
  if (!isPrefixedLocale(locale)) return notFound();
  return <GuidesIndexPage lang={locale} />;
}
