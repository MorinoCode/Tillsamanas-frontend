import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('nearby', 'fa');

export default function NearbyPage() {
  return screenFor('nearby', 'fa');
}
