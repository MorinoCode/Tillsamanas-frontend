import React from 'react';
import type { Metadata } from 'next';
import { HomeClient } from '@/components/app/HomeClient';
import { landingAlternates } from '@/lib/routes';

export const metadata: Metadata = {
  alternates: landingAlternates('fa'),
};

// ISR: the prerendered landing HTML is served from the cache and regenerated
// at most once per minute.
export const revalidate = 60;

export default async function HomePage() {
  // Member discovery is members-only, so the landing is fully static.
  return <HomeClient />;
}
