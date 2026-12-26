import { cardErrorResponse, cardImageResponse } from '@/lib/cardResponse';
import { eventCardElement } from '@/lib/eventCardArt';
import { guideCardContent } from '@/lib/guidePages';
import { isGuideSlug } from '@/lib/guides';
import { isLanguage } from '@/lib/routes';

export const dynamic = 'force-dynamic';

/** Generated 1200×630 preview card for one guide article: `/og/guides/<slug>/<lang>`. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; lang: string }> }
): Promise<Response> {
  const { slug, lang } = await params;
  if (!isLanguage(lang) || !isGuideSlug(slug)) return cardErrorResponse(404, 'Not found');
  return cardImageResponse(eventCardElement(guideCardContent(slug, lang)));
}
