import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('events', 'fa');

export default function EventsPage() {
  return screenFor('events', 'fa');
}
