import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('about', 'fa');

export default function PersianAboutPage() {
  return screenFor('about', 'fa');
}
