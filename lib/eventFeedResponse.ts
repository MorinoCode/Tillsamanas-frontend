import { cityHubBySlug } from './cities';
import { CITY_HUB_COPY } from './cityPages';
import { buildEventFeed, MAX_FEED_EVENTS, type EventFeedCity } from './eventFeed';
import type { Language } from './i18n';
import { getFeedEvents } from './serverApi';
import type { EventItem } from './types';

function notFoundResponse(): Response {
  return new Response('Not found', {
    status: 404,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

/**
 * HTTP response for one localized Atom feed. The feed is built per request
 * from the live public event feed, so a new or cancelled event shows on the
 * next fetch. A short public cache keeps feed readers from hitting the API on
 * every poll without holding stale events for long. When the API fails, the
 * route answers 503 with no-store so readers never cache an empty or partial
 * feed as the complete list.
 */
export async function eventFeedResponse(
  lang: Language,
  city?: EventFeedCity
): Promise<Response> {
  let events: EventItem[];
  try {
    events = await getFeedEvents(MAX_FEED_EVENTS, city?.city);
  } catch {
    return new Response('Event feed temporarily unavailable', {
      status: 503,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }
  return new Response(buildEventFeed(events, lang, Date.now(), city), {
    status: 200,
    headers: {
      'content-type': 'application/atom+xml; charset=utf-8',
      'cache-control': 'public, max-age=300, s-maxage=300',
    },
  });
}

/** HTTP response for one city-filtered Atom feed, or a no-store 404. */
export function cityEventFeedResponse(
  lang: Language,
  slug: string
): Promise<Response> {
  const hub = cityHubBySlug(slug);
  if (!hub) return Promise.resolve(notFoundResponse());
  return eventFeedResponse(lang, {
    slug: hub.slug,
    city: hub.city,
    label: CITY_HUB_COPY[hub.slug][lang].cityLabel,
  });
}
