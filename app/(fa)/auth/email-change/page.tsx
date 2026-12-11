import type { Metadata } from 'next';
import { EmailChangeView } from '@/components/auth/EmailChangeView';
import { authMetadata } from '@/lib/routes';

export const metadata: Metadata = authMetadata('email-change', 'fa');

export default function EmailChangePage() {
  return <EmailChangeView />;
}
