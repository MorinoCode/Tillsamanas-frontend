import type { Metadata } from 'next';
import { GuidesIndexPage } from '@/components/info/GuidesIndexPage';
import { guidesIndexMetadata } from '@/lib/guidePages';

export const metadata: Metadata = guidesIndexMetadata('fa');

export default function PersianGuidesPage() {
  return <GuidesIndexPage lang="fa" />;
}
