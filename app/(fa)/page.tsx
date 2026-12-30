import React from 'react';
import type { Metadata } from 'next';
import { HomeClient } from '@/components/app/HomeClient';
import { JsonLd } from '@/components/JsonLd';
import { getHomeCards, getHomeMembers } from '@/lib/serverApi';
import { siteGraph } from '@/lib/structuredData';
import { landingAlternates } from '@/lib/routes';

export const metadata: Metadata = {
  alternates: landingAlternates('fa'),
};

// ISR: the prerendered landing HTML is served from the cache and regenerated
// at most once per minute.
export const revalidate = 60;

export default async function HomePage() {
  const [cards, members] = await Promise.all([getHomeCards(), getHomeMembers()]);

  // The Organization + WebSite graph ships in the server HTML, not after hydration.
  return (
    <>
      <link
        rel="preload"
        as="image"
        href="/assets/hero/frame-0.webp"
        type="image/webp"
        fetchPriority="high"
      />
      <JsonLd data={siteGraph('fa')} />
      <HomeClient cards={cards} members={members} />
    </>
  );
}
