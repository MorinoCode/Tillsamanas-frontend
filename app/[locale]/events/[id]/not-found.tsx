import { headers } from 'next/headers';
import { NotFoundScreen } from '@/components/NotFoundScreen';
import { isPrefixedLocale, REQUEST_LOCALE_HEADER } from '@/lib/routes';

/**
 * Boundary for `notFound()` thrown by a localized event page. It sits inside
 * the `[locale]` root layout, so the 404 keeps the document language and the
 * app shell. The middleware stamps the address language on the request, which
 * is how this boundary knows whether to show the Swedish or English copy.
 */
export default async function LocaleEventNotFoundBoundary() {
  const requestHeaders = await headers();
  const locale = requestHeaders.get(REQUEST_LOCALE_HEADER) ?? undefined;
  return <NotFoundScreen lang={isPrefixedLocale(locale) ? locale : 'fa'} />;
}
