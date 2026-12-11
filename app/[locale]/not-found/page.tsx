import { NotFoundScreen, NOT_FOUND_METADATA } from '@/components/NotFoundScreen';
import { isPrefixedLocale } from '@/lib/routes';

export const metadata = NOT_FOUND_METADATA;

// Rendered per request: the middleware fetches this route and answers with its
// body under a 404 status, so a cached copy would pin the language of the
// address that warmed it.
export const dynamic = 'force-dynamic';

/**
 * The 404 document for `/en/...` and `/sv/...`. The root layout already set
 * `<html lang dir>` from the segment, so only the copy is chosen here.
 */
export default async function LocalizedNotFound({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <NotFoundScreen lang={isPrefixedLocale(locale) ? locale : 'fa'} />;
}
