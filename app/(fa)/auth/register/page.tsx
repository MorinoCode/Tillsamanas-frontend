import type { Metadata } from 'next';
import { RegisterView } from '@/components/auth/RegisterView';
import { authMetadata } from '@/lib/routes';

export const metadata: Metadata = authMetadata('register', 'fa');

export default function RegisterPage() {
  return <RegisterView />;
}