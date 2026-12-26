import { eventFeedResponse } from '@/lib/eventFeedResponse';
import { isPrefixedLocale } from '@/lib/routes';

export const dynamic = 'force-dynamic';

/** Swedish and English Atom feeds of upcoming public events: `/sv/feed.xml`, `/en/feed.xml`. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> }
): Promise<Response> {
  const { locale } = await params;
  if (!isPrefixedLocale(locale)) {
    return new Response('Not found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }
  return eventFeedResponse(locale);
}
