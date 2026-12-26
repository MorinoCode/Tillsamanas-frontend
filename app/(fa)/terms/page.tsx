import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('terms', 'fa');

export default function TermsPage() {
  return screenFor('terms', 'fa');
}
