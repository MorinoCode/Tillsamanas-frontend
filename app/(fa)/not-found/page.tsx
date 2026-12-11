import { NotFoundScreen, NOT_FOUND_METADATA } from '@/components/NotFoundScreen';

export const metadata = NOT_FOUND_METADATA;

// Rendered per request: the middleware fetches this route and answers with its
// body under a 404 status, so a cached copy would pin the language of the
// address that warmed it.
export const dynamic = 'force-dynamic';

/**
 * The Persian 404 document. `middleware.ts` fetches this route for unknown
 * unprefixed URLs and serves the HTML with the 404 status the page itself
 * cannot set.
 */
export default function PersianNotFound() {
  return <NotFoundScreen lang="fa" />;
}
