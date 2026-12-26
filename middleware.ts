import { NextResponse, type NextRequest } from 'next/server';
import { isCityHubPath } from '@/lib/cities';
import { isEventFeedPath } from '@/lib/eventFeed';
import { isGuidePath } from '@/lib/guides';
import {
  INDEXNOW_REWRITE_HEADER,
  INDEXNOW_REWRITE_VALUE,
  INDEXNOW_ROUTE_PATH,
  indexNowKeyFromPath,
} from '@/lib/indexNow';
import { internalApiBase, isPublicEvent } from '@/lib/internalApi';
import {
  isEventPagePath,
  isKnownScreenPath,
  isSafeEventId,
  localeFromPathname,
  pathWithoutLocale,
  REQUEST_LOCALE_HEADER,
} from '@/lib/routes';

/**
 * Unknown URLs are answered with a real 404 page in the language of the address.
 *
 * `NextResponse.rewrite(url, { status: 404 })` looks like the obvious tool, but
 * this Next version drops the status on a rewrite: the matched page's 200 is
 * kept and only the body changes, so every unknown URL becomes a soft 404. A
 * `notFound()` from a page under a root layout in a dynamic segment
 * (`app/[locale]/layout.tsx`) has a matching trap: on a hard document request
 * the server answers 404 with an empty `__next_error__` shell — no root layout,
 * no `<html lang>` and no not-found markup until client JavaScript runs. Event
 * detail pages therefore do not rely on `notFound()` for their 404: the
 * middleware checks the event first and serves the same localized 404 document
 * as any unknown URL when it is missing, hidden, a demo row or invite-only. A
 * failing API is never turned into a 404; the page renders its error boundary.
 *
 * So the page is rendered through the app itself (a normal GET of the localized
 * 404 route) and served back under a real 404 status. The internal render pass
 * marks itself with `x-tillsamanas-404-render`, so a member who lands on
 * `/en/not-found` directly gets the same 404 instead of a soft one. A client that
 * sends that header itself can get a 200 on those three noindex documents; that
 * is a deliberate trade — the documents are not linked or indexed, and the
 * alternative is a status the framework cannot express. If the internal render
 * fails the middleware falls back to a rewrite, which still shows the localized
 * page (only the status degrades).
 */
const RENDER_HEADER = 'x-tillsamanas-404-render';
const NOT_FOUND_PAGES = new Set(['/not-found', '/en/not-found', '/sv/not-found']);
const EVENT_PREFIX = '/events/';

/** Whether one event detail address may render a page. */
async function eventPageAvailability(path: string): Promise<'ok' | 'missing' | 'unavailable'> {
  let id: string;
  try {
    id = decodeURIComponent(path.slice(EVENT_PREFIX.length));
  } catch {
    return 'missing';
  }
  if (!isSafeEventId(id)) return 'missing';

  try {
    const res = await fetch(`${internalApiBase()}/events/${encodeURIComponent(id)}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(2000),
    });
    if (res.status === 404) return 'missing';
    if (!res.ok) return 'unavailable';
    const json = (await res.json()) as { success?: unknown; data?: unknown } | null;
    if (!json || typeof json !== 'object' || json.success !== true) return 'unavailable';
    const data = json.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object') return 'unavailable';
    // The API returns demo rows and invite-only events to guests; neither has
    // a public page.
    return isPublicEvent(data) ? 'ok' : 'missing';
  } catch {
    return 'unavailable';
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Persian is the unprefixed default, so `/fa/...` is not a route. A member
  // who guesses the prefix gets the same screen by redirect instead of a 404.
  if (pathname === '/fa' || pathname.startsWith('/fa/')) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }

  // IndexNow key file: /<key>.txt is rewritten to the key route, which serves
  // the key only when the file name matches INDEXNOW_KEY. The marker header
  // lets that internal rewrite pass while a direct /indexnow-key stays a 404.
  if (
    pathname === INDEXNOW_ROUTE_PATH &&
    request.headers.get(INDEXNOW_REWRITE_HEADER) === INDEXNOW_REWRITE_VALUE
  ) {
    return NextResponse.next();
  }
  const indexNowKey = indexNowKeyFromPath(pathname);
  if (indexNowKey) {
    const url = request.nextUrl.clone();
    url.pathname = INDEXNOW_ROUTE_PATH;
    url.search = '';
    url.searchParams.set('key', indexNowKey);
    const headers = new Headers(request.headers);
    headers.set(INDEXNOW_REWRITE_HEADER, INDEXNOW_REWRITE_VALUE);
    return NextResponse.rewrite(url, { request: { headers } });
  }

  // Universal Links / App Links and passkey association files answer themselves
  // from env. They must bypass the localized 404 fallback even while unset.
  if (
    pathname === '/.well-known/apple-app-site-association' ||
    pathname === '/.well-known/assetlinks.json'
  ) {
    return NextResponse.next();
  }

  // The flow-map route gates itself with USERFLOW_DOC and returns 404 when the
  // flag is off. Let it answer instead of the unknown-URL fallback.
  if (pathname === '/userflow') return NextResponse.next();

  // The icon gallery is a development-only review page. In production it is
  // just an unknown URL and gets the localized 404 below.
  if (pathname === '/dev/icons' && process.env.NODE_ENV !== 'production') {
    return NextResponse.next();
  }

  const isRenderTarget = NOT_FOUND_PAGES.has(pathname);
  const isRenderPass = request.headers.get(RENDER_HEADER) === '1';

  // The inner render of a 404 document: let the route answer 200.
  if (isRenderTarget && isRenderPass) return NextResponse.next();

  const path = pathWithoutLocale(pathname);

  // The national and city Atom feeds answer their own request. An unsupported
  // prefix such as /de/feed.xml or an unknown city falls through to the
  // localized 404 below.
  if (!isRenderTarget && isEventFeedPath(pathname)) return NextResponse.next();

  // A real screen, one of the four city hubs or a known guide keeps its own
  // response. An unknown city or guide slug falls through to the localized
  // 404 below.
  if (!isRenderTarget && (isKnownScreenPath(path) || isCityHubPath(path) || isGuidePath(path))) {
    return NextResponse.next();
  }

  // An event detail page is allowed through only when the event has a public
  // page. It carries the address language for the page's not-found boundary
  // (the race where an event disappears between this check and the render).
  if (!isRenderTarget && isEventPagePath(path)) {
    const availability = await eventPageAvailability(path);
    if (availability !== 'missing') {
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set(REQUEST_LOCALE_HEADER, localeFromPathname(pathname));
      return NextResponse.next({ request: { headers: requestHeaders } });
    }
  }

  // An unsupported prefix (`/de/events`) falls back to the default language.
  const locale = localeFromPathname(pathname);
  const target = new URL(locale === 'fa' ? '/not-found' : `/${locale}/not-found`, request.url);

  try {
    const rendered = await fetch(target, {
      method: 'GET',
      headers: { [RENDER_HEADER]: '1' },
      // A hung self-render must not hold the unknown URL open forever; the
      // catch below still serves the localized rewrite.
      signal: AbortSignal.timeout(2500),
    });
    if (!rendered.ok) throw new Error(`404 page answered ${rendered.status}`);

    const headers = new Headers({
      'content-type': rendered.headers.get('content-type') ?? 'text/html; charset=utf-8',
    });
    // The document is per-URL and per-language; never let a shared cache reuse it.
    const cacheControl = rendered.headers.get('cache-control');
    if (cacheControl) headers.set('cache-control', cacheControl);

    return new NextResponse(request.method === 'HEAD' ? null : await rendered.text(), {
      status: 404,
      headers,
    });
  } catch {
    // The app could not render its own 404 page (for example the server cannot
    // reach its own origin). The rewrite still shows the localized page; only
    // the status degrades, which beats a blank error.
    return NextResponse.rewrite(target, { status: 404 });
  }
}

export const config = {
  matcher: [
    // Everything that can be a page, but not the framework, not the asset tree,
    // not the generated metadata routes, and not an asset by extension — a
    // missing `.png`/`.js` stays a cheap 404 instead of a full document. The
    // list is explicit so a page-looking URL such as `/en/events.html` — and
    // `/en/anything.json`, which is a page URL, not an asset — still gets the
    // localized 404 rather than Next's language-less default page. Only real
    // asset suffixes are excluded.
    '/((?!_next/|assets/|og/|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:png|jpe?g|gif|svg|webp|avif|ico|css|js|mjs|woff2?|ttf|otf|eot|mp4|webm|pdf)$).*)',
  ],
};
