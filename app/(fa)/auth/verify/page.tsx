import type { Metadata } from 'next';
import { VerifyEmailView } from '@/components/auth/VerifyEmailView';
import { authMetadata } from '@/lib/routes';

export const metadata: Metadata = authMetadata('verify', 'fa');

export default function VerifyEmailPage() {
  return <VerifyEmailView />;
}
