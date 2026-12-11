import type { EventItem } from './types';
import { toEventCard } from './api-client/map';
import { asEvent, asRecordOrNull } from './api-client/parse';

/**
 * Server-only data access for the initial (SEO/first-paint) render.
 *
 * The browser code keeps using `lib/api.ts` with the PUBLIC base URL; this
 * helper talks to the API from the Next.js server (container network in
 * production) so the landing HTML already contains real data.
 */
const API_INTERNAL_URL = (
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1'
).replace(/\/$/, '');

// The root layout is used by every route, so a single outage produced a dozen
// identical warnings per build. One line is enough to notice it.
let warnedAboutApi = false;
function warnOnce(message: string) {
  if (warnedAboutApi) return;
  warnedAboutApi = true;
  console.warn(message);
}

async function fetchJson(path: string): Promise<unknown> {
  const res = await fetch(`${API_INTERNAL_URL}${path}`, {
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
