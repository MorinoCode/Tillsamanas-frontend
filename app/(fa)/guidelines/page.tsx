import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('guidelines', 'fa');

export default function GuidelinesPage() {
  return screenFor('guidelines', 'fa');
}
