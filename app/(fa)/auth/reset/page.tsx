import type { Metadata } from 'next';
import { ResetPasswordView } from '@/components/auth/ResetPasswordView';
import { authMetadata } from '@/lib/routes';

export const metadata: Metadata = authMetadata('reset', 'fa');

export default function ResetPasswordPage() {
  return <ResetPasswordView />;
}
