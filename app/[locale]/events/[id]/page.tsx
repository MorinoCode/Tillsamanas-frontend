import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { EventPageView } from '@/components/app/pages/EventPageView';
import { EVENT_NOT_FOUND_METADATA, eventPageMetadata, relatedUpcomingEvents } from '@/lib/eventPages';
import { isPrefixedLocale } from '@/lib/routes';
import { getSitemapEvents, loadPublicEvent } from '@/lib/serverApi';
import { eventPageGraph } from '@/lib/structuredData';

interface LocaleEventPageProps {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata({ params }: LocaleEventPageProps): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isPrefixedLocale(locale)) return EVENT_NOT_FOUND_METADATA;
  const result = await loadPublicEvent(id);
  return result.status === 'ok' ? eventPageMetadata(result.event, locale) : EVENT_NOT_FOUND_METADATA;
}

export default async function LocalizedEventPage({ params }: LocaleEventPageProps) {
  const { locale, id } = await params;
  if (!isPrefixedLocale(locale)) return notFound();
  const result = await loadPublicEvent(id);
  if (result.status === 'unavailable') {
    throw new Error('Event details are temporarily unavailable.');
  }
  if (result.status === 'not-found') return notFound();
  const relatedEvents = relatedUpcomingEvents(result.event, await getSitemapEvents());

  return (
    <>
      <JsonLd data={eventPageGraph(result.event, locale)} />
      <EventPageView event={result.event} lang={locale} relatedEvents={relatedEvents} />
    </>
  );
}
