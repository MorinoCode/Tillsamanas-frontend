import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('profile', 'fa');

export default function ProfilePage() {
  return screenFor('profile', 'fa');
}
