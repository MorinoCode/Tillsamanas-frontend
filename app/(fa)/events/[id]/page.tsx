import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { EventPageView } from '@/components/app/pages/EventPageView';
import { EVENT_NOT_FOUND_METADATA, eventPageMetadata, relatedUpcomingEvents } from '@/lib/eventPages';
import { getSitemapEvents, loadPublicEvent } from '@/lib/serverApi';
import { eventPageGraph } from '@/lib/structuredData';

interface PersianEventPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PersianEventPageProps): Promise<Metadata> {
  const { id } = await params;
  const result = await loadPublicEvent(id);
  return result.status === 'ok' ? eventPageMetadata(result.event, 'fa') : EVENT_NOT_FOUND_METADATA;
}

export default async function PersianEventPage({ params }: PersianEventPageProps) {
  const { id } = await params;
  const result = await loadPublicEvent(id);
  if (result.status === 'unavailable') {
    throw new Error('Event details are temporarily unavailable.');
  }
  if (result.status === 'not-found') return notFound();
  const relatedEvents = relatedUpcomingEvents(result.event, await getSitemapEvents());

  return (
    <>
      <JsonLd data={eventPageGraph(result.event, 'fa')} />
      <EventPageView event={result.event} lang="fa" relatedEvents={relatedEvents} />
    </>
  );
}
