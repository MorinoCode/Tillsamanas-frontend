import type { Metadata } from 'next';
import { LoginView } from '@/components/auth/LoginView';
import { authMetadata } from '@/lib/routes';

export const metadata: Metadata = authMetadata('login', 'fa');

export default function LoginPage() {
  return <LoginView />;
}