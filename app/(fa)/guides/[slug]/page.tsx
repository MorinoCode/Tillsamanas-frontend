import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GuidePageView } from '@/components/info/GuidePageView';
import { guideMetadata } from '@/lib/guidePages';
import { isGuideSlug } from '@/lib/guides';
import { NOT_FOUND_METADATA } from '@/lib/siteMetadata';

interface PersianGuidePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PersianGuidePageProps): Promise<Metadata> {
  const { slug } = await params;
  return isGuideSlug(slug) ? guideMetadata(slug, 'fa') : NOT_FOUND_METADATA;
}

export default async function PersianGuidePage({ params }: PersianGuidePageProps) {
  const { slug } = await params;
  if (!isGuideSlug(slug)) return notFound();
  return <GuidePageView slug={slug} lang="fa" />;
}
