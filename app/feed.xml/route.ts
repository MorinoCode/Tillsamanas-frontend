import { eventFeedResponse } from '@/lib/eventFeedResponse';

export const dynamic = 'force-dynamic';

/** Persian Atom feed of upcoming public events: `/feed.xml`. */
export function GET(): Promise<Response> {
  return eventFeedResponse('fa');
}
