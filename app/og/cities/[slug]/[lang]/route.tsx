import { cardErrorResponse, cardImageResponse } from '@/lib/cardResponse';
import { cityHubBySlug } from '@/lib/cities';
import { cityHubCardContent } from '@/lib/cityPages';
import { eventCardElement } from '@/lib/eventCardArt';
import { isLanguage } from '@/lib/routes';

export const dynamic = 'force-dynamic';

/** Generated 1200×630 preview card for one city hub: `/og/cities/<slug>/<lang>`. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; lang: string }> }
): Promise<Response> {
  const { slug, lang } = await params;
  const hub = cityHubBySlug(slug);
  if (!isLanguage(lang) || !hub) return cardErrorResponse(404, 'Not found');
  return cardImageResponse(eventCardElement(cityHubCardContent(hub, lang)));
}
