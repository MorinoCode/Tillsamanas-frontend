import type { Metadata } from 'next';
import { screenFor } from '@/components/app/screens';
import { appRouteMetadata } from '@/lib/routes';

export const metadata: Metadata = appRouteMetadata('chat', 'fa');

export default function ChatPage() {
  return screenFor('chat', 'fa');
}
