import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { CityPageView } from '@/components/app/pages/CityPageView';
import { cityHubBySlug } from '@/lib/cities';
import { cityHubMetadata, cityPageGraph, cityUpcomingEvents } from '@/lib/cityPages';
import { isPrefixedLocale } from '@/lib/routes';
import { getSitemapEvents } from '@/lib/serverApi';
import { NOT_FOUND_METADATA } from '@/lib/siteMetadata';

interface LocaleCityPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: LocaleCityPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isPrefixedLocale(locale)) return NOT_FOUND_METADATA;
  const hub = cityHubBySlug(slug);
  return hub ? cityHubMetadata(hub, locale) : NOT_FOUND_METADATA;
}

export default async function LocalizedCityPage({ params }: LocaleCityPageProps) {
  const { locale, slug } = await params;
  if (!isPrefixedLocale(locale)) return notFound();
  const hub = cityHubBySlug(slug);
  if (!hub) return notFound();

  const feed = await getSitemapEvents();
  const events = cityUpcomingEvents(feed, hub.city);
  return (
    <>
      <JsonLd data={cityPageGraph(hub, feed, locale)} />
      <CityPageView hub={hub} events={events} lang={locale} />
    </>
  );
}
