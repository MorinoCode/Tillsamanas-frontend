import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('privacy', 'fa');

export default function PrivacyPage() {
  return screenFor('privacy', 'fa');
}
