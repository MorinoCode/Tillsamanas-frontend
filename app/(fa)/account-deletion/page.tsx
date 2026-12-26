import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('account-deletion', 'fa');

export default function AccountDeletionPage() {
  return screenFor('account-deletion', 'fa');
}
