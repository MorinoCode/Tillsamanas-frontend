import { NextResponse, type NextRequest } from 'next/server';
import { isKnownScreenPath, localeFromPathname, pathWithoutLocale } from '@/lib/routes';

/**
 * Unknown URLs are answered with a real 404 page in the language of the address.
 *
 * `NextResponse.rewrite(url, { status: 404 })` looks like the obvious tool, but
 * this Next version drops the status on a rewrite: the matched page's 200 is
 * kept and only the body changes, so every unknown URL becomes a soft 404. The
 * App Router has the mirror problem: a `notFound()` thrown under a root layout
 * that lives in a dynamic segment (`app/[locale]/layout.tsx`) is not caught by a
 * segment `not-found.tsx`; the response is Next's language-less error document.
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Persian is the unprefixed default, so `/fa/...` is not a route. A member
  // who guesses the prefix gets the same screen by redirect instead of a 404.
  if (pathname === '/fa' || pathname.startsWith('/fa/')) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }

  // The flow-map route gates itself with USERFLOW_DOC and returns 404 when the
  // flag is off. Let it answer instead of the unknown-URL fallback.
  if (pathname === '/userflow') return NextResponse.next();

  const isRenderTarget = NOT_FOUND_PAGES.has(pathname);
  const isRenderPass = request.headers.get(RENDER_HEADER) === '1';

  // The inner render of a 404 document: let the route answer 200.
  if (isRenderTarget && isRenderPass) return NextResponse.next();

  // A real screen keeps its own response.
  if (!isRenderTarget && isKnownScreenPath(pathWithoutLocale(pathname))) {
    return NextResponse.next();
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
    '/((?!_next/|assets/|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpe?g|gif|svg|webp|avif|ico|css|js|mjs|woff2?|ttf|otf|eot|mp4|webm|pdf)$).*)',
  ],
};
