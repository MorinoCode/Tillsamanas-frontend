import { cardErrorResponse, cardImageResponse } from '@/lib/cardResponse';
import { eventCardElement } from '@/lib/eventCardArt';
import { guideIndexCardContent } from '@/lib/guidePages';
import { isLanguage } from '@/lib/routes';

export const dynamic = 'force-dynamic';

/**
 * Generated 1200×630 preview card for the guides index: `/og/guides/<lang>`.
 * The segment is named `slug` because Next.js requires one dynamic parameter
 * name per sibling branch; guide articles reuse the same branch at one level
 * deeper (`/og/guides/<slug>/<lang>`).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
): Promise<Response> {
  const { slug } = await params;
  if (!isLanguage(slug)) return cardErrorResponse(404, 'Not found');
  return cardImageResponse(eventCardElement(guideIndexCardContent(slug)));
}
