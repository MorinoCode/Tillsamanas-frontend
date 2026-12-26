import { cityEventFeedResponse } from '@/lib/eventFeedResponse';
import { isPrefixedLocale } from '@/lib/routes';

export const dynamic = 'force-dynamic';

interface LocaleCityFeedProps {
  params: Promise<{ locale: string; slug: string }>;
}

/** Swedish and English Atom feeds of upcoming public events in one city hub. */
export async function GET(
  _request: Request,
  { params }: LocaleCityFeedProps
): Promise<Response> {
  const { locale, slug } = await params;
  if (!isPrefixedLocale(locale)) {
    return new Response('Not found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }
  return cityEventFeedResponse(locale, slug);
}
