/**
 * Helpers shared by the middleware and the server page loader. They live in
 * one module so the two sides agree on where the internal API lives and which
 * events are public.
 */

const FALLBACK_API_URL = 'http://localhost:4000/api/v1';

/** Base URL of the API as seen from the Next.js server (never loopback in prod). */
export function internalApiBase(): string {
  return (
    process.env.API_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    FALLBACK_API_URL
  ).replace(/\/$/, '');
}

/** The minimal event fields the visibility rule reads (typed rows or raw JSON). */
export interface EventVisibilityFields {
  isDemo?: unknown;
  joinPolicy?: unknown;
}

/**
 * An event that may be shown as public: not a seeded demo row and not
 * invite-only. Demo rows and invite-only events have no public page, no card
 * link and no sitemap entry.
 */
export function isPublicEvent(event: EventVisibilityFields): boolean {
  return event.isDemo !== true && event.joinPolicy !== 'INVITE_ONLY';
}
