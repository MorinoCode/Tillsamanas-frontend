import React from 'react';
import { render, type RenderResult } from '@testing-library/react';
import type { Mock } from 'vitest';
import { AppProvider } from '@/context/AppContext';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';
import type { EventItem, HomeCard, HomeMember, User } from '@/lib/types';

export const routerMock = (
  globalThis as typeof globalThis & {
    __nextRouter: {
      push: Mock;
      replace: Mock;
      refresh: Mock;
      back: Mock;
      forward: Mock;
      prefetch: Mock;
    };
  }
).__nextRouter;

export function invokeReactHandler(element: Element, name: 'onClick'): void {
  const key = Object.keys(element).find((candidate) => candidate.startsWith('__reactProps$'));
  if (!key) throw new Error('React props not found on element');
  const props = (element as unknown as Record<string, Record<string, () => void>>)[key];
  props[name]();
}

export function setPathname(pathname: string): void {
  (
    globalThis as typeof globalThis & { __nextPathname: string }
  ).__nextPathname = pathname;
}

export async function renderWithApp(
  ui: React.ReactElement,
  options: { initialEvents?: EventItem[]; pathname?: string } = {}
): Promise<RenderResult> {
  setPathname(options.pathname ?? '/');
  return render(
    <AppProvider initialEvents={options.initialEvents}>{ui}</AppProvider>
  );
}

export const member: User = {
  id: 'u1',
  email: 'sara@example.test',
  guidelinesVersion: COMMUNITY_GUIDELINES_VERSION,
  name: 'Sara',
  age: 31,
  city: 'Stockholm',
  avatarUrl: '/assets/images/avatar-placeholder.png',
  photos: [],
  bio: 'Fika and poetry',
  interests: ['Coffee / Fika', 'Poetry'],
  languages: ['FA', 'SV', 'EN'],
  isVerified: true,
  isPrivateMode: false,
  isHosting: false,
  eventsJoinedCount: 4,
};

export function makeHomeMember(overrides: Partial<HomeMember> = {}): HomeMember {
  const text = (lang: string) => ({
    name: `Member ${lang}`,
    city: 'Uppsala',
    bio: 'Fika and poetry',
    interests: ['Poetry'],
  });
  return {
    id: 'p1',
    imageUrl: '/assets/images/avatar-placeholder.png',
    age: 29,
    content: { fa: text('fa'), sv: text('sv'), en: text('en') },
    ...overrides,
  };
}

export function makeHomeCard(overrides: Partial<HomeCard> = {}): HomeCard {
  const text = (lang: string) => ({
    title: `Card ${lang}`,
    subtitle: 'Stockholm',
    description: 'An evening together.',
    buttonLabel: 'See more',
    stats: ['20 kr', '18:00', '12', 'Sara'].map((value) => ({ value, label: 'fact' })),
  });
  return {
    id: 'c1',
    imageUrl: '/assets/images/event-placeholder.png',
    linkUrl: '/events',
    content: { fa: text('fa'), sv: text('sv'), en: text('en') },
    ...overrides,
  };
}

export function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'e1',
    title: 'Poetry and fika',
    category: 'CULTURE',
    startsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    endsAt: null,
    city: 'Stockholm',
    venue: 'Södermalm',
    publicArea: 'Södermalm',
    joinPolicy: 'OPEN',
    priceSEK: 0,
    isFree: true,
    imageUrl: '/assets/images/event-placeholder.png',
    description: 'An evening of poetry.',
    isGoing: false,
    attendeeCount: 3,
    isDemo: false,
    ...overrides,
  };
}
