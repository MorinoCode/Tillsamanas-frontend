import type { EventItem } from './types';
import { toEventCard, toEventDetail } from './api-client/map';
import { asEvent, asRecordOrNull } from './api-client/parse';
import { isListedEvent, isPublicEventPage } from './eventPages';
import { internalApiBase } from './internalApi';
import { isSafeEventId } from './routes';

/**
 * Server-only data access for the initial (SEO/first-paint) render.
 *
 * The browser code keeps using `lib/api.ts` with the PUBLIC base URL; this
 * helper talks to the API from the Next.js server (container network in
 * production) so the landing HTML already contains real data.
 */
// The root layout is used by every route, so a single outage produced a dozen
// identical warnings per build. One line is enough to notice it.
let warnedAboutApi = false;
function warnOnce(message: string) {
  if (warnedAboutApi) return;
  warnedAboutApi = true;
  console.warn(message);
}

async function fetchJson(path: string): Promise<unknown> {
  const res = await fetch(`${internalApiBase()}${path}`, {
    headers: { accept: 'application/json' },
    // A slow or dead API must not hold every page (including 404s) below the
    // document `load` event. The page falls back to client fetching instead.
    signal: AbortSignal.timeout(2500),
    // A cache:no-store fetch keeps a failed API call from poisoning the Next
    // data cache: on a dynamic 404 rewrite that failure left the response
    // stream open. Pages render on demand and fall back to client fetching.
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Server data request failed: ${path} -> HTTP ${res.status}`);
  }

  return res.json();
}

export type EventPageResult =
  | { status: 'ok'; event: EventItem }
  | { status: 'not-found' }
  | { status: 'unavailable' };

/**
 * Fetch one event for its detail page. A missing or hidden event is a stable
 * `not-found`; a network failure, timeout or unexpected payload is
 * `unavailable`, so a passing API outage can never be cached or rendered as a
 * 404 for an event that still exists.
 */
export async function getEventForPage(id: string): Promise<EventPageResult> {
  if (!isSafeEventId(id)) return { status: 'not-found' };

  try {
    const res = await fetch(`${internalApiBase()}/events/${encodeURIComponent(id)}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
    });
    if (res.status === 404) return { status: 'not-found' };
    if (!res.ok) return { status: 'unavailable' };

    const json = asRecordOrNull(await res.json());
    if (!json || json.success !== true || json.data == null) return { status: 'unavailable' };
    return { status: 'ok', event: toEventDetail(asEvent(json.data, 'data')) };
  } catch {
    return { status: 'unavailable' };
  }
}

/**
 * The event a public detail page may show: the fetched event, unless it is a
 * demo row or invite-only (the API returns those to guests, the page must not
 * publish them).
 */
export async function loadPublicEvent(id: string): Promise<EventPageResult> {
  const result = await getEventForPage(id);
  if (result.status === 'not-found' || result.status === 'unavailable') return result;
  if (!isPublicEventPage(result.event)) {
    return { status: 'not-found' };
  }
  // A public page renders without viewer credentials: never carry private
  // address, private details, or Swish payment info into its props, even if an API response has them.
  const event: EventItem = { ...result.event };
  delete event.privateVenue;
  delete event.privateDetails;
  delete event.swishNumber;
  delete event.swishRecipient;
  return { status: 'ok', event };
}

type EventsPage = { items: EventItem[]; next: string | null };

async function fetchEventsPage(cursor: string | null, city?: string): Promise<EventsPage> {
  const query = new URLSearchParams({ limit: '100' });
  if (city) query.set('city', city);
  if (cursor) query.set('cursor', cursor);
  const json = asRecordOrNull(await fetchJson(`/events?${query.toString()}`));
  const data = json && Array.isArray(json.data) ? json.data : [];
  const items = data.map((event, index) =>
    toEventCard(asEvent(event, `data[${index}]`), false)
  );
  const pagination = asRecordOrNull(json?.pagination);
  const next =
    pagination && typeof pagination.nextCursor === 'string' && pagination.nextCursor
      ? pagination.nextCursor
      : null;
  return { items, next };
}

/**
 * Every upcoming event, following the API cursor past the first page. Used by
 * the sitemap and city pages, which must keep listing events after the feed
 * grows beyond 100. A failure on a later page keeps the pages already
 * collected.
 */
export async function getSitemapEvents(): Promise<EventItem[]> {
  const events: EventItem[] = [];
  let cursor: string | null = null;

  try {
    for (let page = 0; page < 50; page += 1) {
      const result = await fetchEventsPage(cursor);
      events.push(...result.items);
      if (!result.next) break;
      cursor = result.next;
    }
  } catch (err) {
    warnOnce(`[serverApi] events unavailable for sitemap/feed: ${(err as Error).message}`);
  }

  return events;
}

/**
 * Events for the Atom feeds. Unlike the forgiving sitemap loader, a failed
 * page throws so the feed route can answer with a no-store error instead of
 * publishing an empty or partial feed. Paging stops as soon as enough listed
 * events are collected, because the feed never shows more than that.
 */
export async function getFeedEvents(limit: number, city?: string): Promise<EventItem[]> {
  const events: EventItem[] = [];
  let listed = 0;
  let cursor: string | null = null;

  try {
    for (let page = 0; page < 50; page += 1) {
      const result = await fetchEventsPage(cursor, city);
      events.push(...result.items);
      listed += result.items.filter((event) => isListedEvent(event)).length;
      if (listed >= limit || !result.next) break;
      cursor = result.next;
    }
  } catch (err) {
    warnOnce(`[serverApi] events unavailable for sitemap/feed: ${(err as Error).message}`);
    throw err;
  }

  return events;
}

export async function getInitialEvents(): Promise<EventItem[]> {
  try {
    const json = asRecordOrNull(await fetchJson('/events?limit=100'));
    const data = json && Array.isArray(json.data) ? json.data : [];

    return data.map((event, index) =>
      toEventCard(asEvent(event, `data[${index}]`), false)
    );
  } catch (err) {
    // The marketing site renders in the root layout, so a single API hiccup must
    // not turn every page (and every build) into a 500. Fall back to no seed and
    // let the client fetch once the API is reachable again.
    warnOnce(`[serverApi] events unavailable for server render: ${(err as Error).message}`);
    return [];
  }
}
