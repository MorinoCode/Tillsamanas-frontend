import { cardErrorResponse, cardImageResponse } from '@/lib/cardResponse';
import { eventCardContent } from '@/lib/eventCard';
import { eventCardElement } from '@/lib/eventCardArt';
import { isLanguage } from '@/lib/routes';
import { loadPublicEvent } from '@/lib/serverApi';

export const dynamic = 'force-dynamic';

/**
 * Generated 1200×630 link preview card for one public event without a cover
 * image: `/og/events/<id>/<lang>`. Demo, invite-only and unknown events answer
 * 404, and an API outage answers 503 so crawlers never cache a false 404.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; lang: string }> }
): Promise<Response> {
  const { id, lang } = await params;
  if (!isLanguage(lang)) return cardErrorResponse(404, 'Not found');

  const result = await loadPublicEvent(id);
  if (result.status === 'not-found') return cardErrorResponse(404, 'Not found');
  if (result.status === 'unavailable') {
    return cardErrorResponse(503, 'Preview card temporarily unavailable');
  }

  return cardImageResponse(eventCardElement(eventCardContent(result.event, lang)));
}
