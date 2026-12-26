import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('contact', 'fa');

export default function PersianContactPage() {
  return screenFor('contact', 'fa');
}
