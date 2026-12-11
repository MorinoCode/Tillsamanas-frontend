import type { Metadata } from 'next';
import { ForgotPasswordView } from '@/components/auth/ForgotPasswordView';
import { authMetadata } from '@/lib/routes';

export const metadata: Metadata = authMetadata('forgot', 'fa');

export default function ForgotPasswordPage() {
  return <ForgotPasswordView />;
}
