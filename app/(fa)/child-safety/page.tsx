import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('child-safety', 'fa');

export default function ChildSafetyPage() {
  return screenFor('child-safety', 'fa');
}
