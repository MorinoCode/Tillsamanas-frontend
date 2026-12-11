import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { API, type Account, bearer } from './accounts';

export const FIXTURE_MARKER = '[PW] ';

interface EventFixtureOptions {
  joinPolicy?: 'OPEN' | 'APPROVAL' | 'INVITE_ONLY';
  spotsLeft?: number | null;
  startsAt?: string;
  endsAt?: string;
  venue?: string;
  publicArea?: string;
  privateVenue?: string;
  privateDetails?: string;
}

/** Create one reserved-host event through the real API for a browser journey. */
export async function createEventFixture(
  request: APIRequestContext,
  host: Account,
  title: string,
  options: EventFixtureOptions = {}
): Promise<{ id: string; title: string }> {
  const created = await request.post(`${API}/events`, {
    headers: bearer(host),
    data: {
      title,
      category: 'FIKA',
      startsAt: options.startsAt ?? new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      ...(options.endsAt ? { endsAt: options.endsAt } : {}),
      city: 'Stockholm',
      venue: options.venue ?? 'Drop Coffee, Stockholm',
      ...(options.publicArea ? { publicArea: options.publicArea } : {}),
      ...(options.privateVenue ? { privateVenue: options.privateVenue } : {}),
      ...(options.privateDetails ? { privateDetails: options.privateDetails } : {}),
      imageUrl: '/assets/images/event-placeholder.png',
      description: `${FIXTURE_MARKER}Browser journey fixture.`,
      joinPolicy: options.joinPolicy ?? 'OPEN',
      ...(options.spotsLeft !== undefined ? { spotsLeft: options.spotsLeft } : {}),
    },
  });
  expect(created.status(), 'create the browser fixture event').toBe(201);
  return (await created.json()).data as { id: string; title: string };
}

/**
 * Find one unique event through the real search control.
 *
 * The shared database keeps cancelled fixtures visible and accumulates rows
 * across runs, so a new event is not guaranteed to be on the first feed page.
 * Search is part of the product path and keeps the journey deterministic.
 */
export async function searchEventCard(page: Page, title: string): Promise<Locator> {
  const search = page.getByRole('searchbox', { name: /Search events/ });
  await expect(search).toBeVisible({ timeout: 15_000 });
  await search.fill(title);
  const card = page.locator('article', { hasText: title }).first();
  await expect(card).toBeVisible({ timeout: 15_000 });
  return card;
}
