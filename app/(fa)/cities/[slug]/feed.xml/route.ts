import { cityEventFeedResponse } from '@/lib/eventFeedResponse';

export const dynamic = 'force-dynamic';

interface PersianCityFeedProps {
  params: Promise<{ slug: string }>;
}

/** Persian Atom feed of upcoming public events in one city hub. */
export async function GET(
  _request: Request,
  { params }: PersianCityFeedProps
): Promise<Response> {
  const { slug } = await params;
  return cityEventFeedResponse('fa', slug);
}
