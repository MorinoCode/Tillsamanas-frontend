import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { CityPageView } from '@/components/app/pages/CityPageView';
import { cityHubBySlug } from '@/lib/cities';
import { cityHubMetadata, cityPageGraph, cityUpcomingEvents } from '@/lib/cityPages';
import { getSitemapEvents } from '@/lib/serverApi';
import { NOT_FOUND_METADATA } from '@/lib/siteMetadata';

interface PersianCityPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PersianCityPageProps): Promise<Metadata> {
  const { slug } = await params;
  const hub = cityHubBySlug(slug);
  return hub ? cityHubMetadata(hub, 'fa') : NOT_FOUND_METADATA;
}

export default async function PersianCityPage({ params }: PersianCityPageProps) {
  const { slug } = await params;
  const hub = cityHubBySlug(slug);
  if (!hub) return notFound();

  const feed = await getSitemapEvents();
  const events = cityUpcomingEvents(feed, hub.city);
  return (
    <>
      <JsonLd data={cityPageGraph(hub, feed, 'fa')} />
      <CityPageView hub={hub} events={events} lang="fa" />
    </>
  );
}
