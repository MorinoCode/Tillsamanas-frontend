import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('invites', 'fa');

export default function InvitesPage() {
  return screenFor('invites', 'fa');
}
