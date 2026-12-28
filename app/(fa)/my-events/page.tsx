import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('my-events', 'fa');

export default function MyEventsPage() {
  return screenFor('my-events', 'fa');
}
