import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config, middleware } from '../../middleware';

const RENDER_HEADER = 'x-tillsamanas-404-render';

function run(
  pathname: string,
  init: { method?: string; render?: boolean; headers?: Record<string, string> } = {}
) {
  return middleware(
    new NextRequest(`https://tillsamanas.test${pathname}`, {
      method: init.method ?? 'GET',
      headers: {
        ...(init.render ? { [RENDER_HEADER]: '1' } : {}),
        ...init.headers,
      },
    })
  );
}

function htmlResponse(
  body = '<html lang="en">404</html>',
  headers: Record<string, string> = { 'content-type': 'text/html; charset=utf-8' }
) {
  return new Response(body, { status: 200, headers });
}

describe('localized routing middleware', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each([
    '/events',
    '/en/events',
    '/sv/events',
    '/chat',
    '/en/auth/login',
    '/cities/stockholm',
    '/sv/cities/goteborg',
    '/en/cities/malmo',
    '/cities/uppsala',
    '/about',
    '/sv/about',
    '/en/contact',
    '/account-deletion',
    '/sv/account-deletion',
    '/en/account-deletion',
    '/guides',
    '/sv/guides',
    '/en/guides/fika-planning',
    '/guides/host-a-safe-meetup',
  ])(
    'lets the known screen %s through',
    async (pathname) => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const response = await run(pathname);
      expect(response.headers.get('x-middleware-next')).toBe('1');
      expect(response.status).toBe(200);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it.each([
    '/feed.xml',
    '/sv/feed.xml',
    '/en/feed.xml',
    '/cities/stockholm/feed.xml',
    '/sv/cities/goteborg/feed.xml',
    '/en/cities/malmo/feed.xml',
    '/en/cities/uppsala/feed.xml',
  ])(
    'lets the Atom feed %s answer itself',
    async (pathname) => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const response = await run(pathname);
      expect(response.headers.get('x-middleware-next')).toBe('1');
      expect(response.status).toBe(200);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it.each(['/de/feed.xml', '/de/cities/stockholm/feed.xml', '/cities/paris/feed.xml'])(
    'sends the unsupported feed %s to the localized 404',
    async (pathname) => {
      const fetchMock = vi.fn().mockResolvedValue(htmlResponse());
      vi.stubGlobal('fetch', fetchMock);

      const response = await run(pathname);
      expect(response.status).toBe(404);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(String(fetchMock.mock.calls[0][0])).toContain('/not-found');
    }
  );

  function apiEvent(overrides: Record<string, unknown> = {}) {
    return new Response(JSON.stringify({ success: true, data: { isDemo: false, joinPolicy: 'OPEN', ...overrides } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  it.each([
    ['/events/evt-1', 'fa'],
    ['/en/events/evt-1', 'en'],
    ['/sv/events/evt-1', 'sv'],
  ])('lets the event page %s through with its language header', async (pathname, lang) => {
    const fetchMock = vi.fn().mockResolvedValue(apiEvent());
    vi.stubGlobal('fetch', fetchMock);

    const response = await run(pathname);
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(response.headers.get('x-middleware-request-x-tillsamanas-locale')).toBe(lang);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.tillsamanas.test/api/v1/events/evt-1');
    expect(init.cache).toBeUndefined();
  });

  it.each([
    ['/events/demo', () => apiEvent({ isDemo: true }), '/not-found'],
    ['/en/events/invite', () => apiEvent({ joinPolicy: 'INVITE_ONLY' }), '/en/not-found'],
    ['/sv/events/missing', () => new Response('{"success":false}', { status: 404 }), '/sv/not-found'],
  ])('serves %s as a localized 404 when the event has no public page', async (pathname, answer, target) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(answer()).mockResolvedValueOnce(htmlResponse());
    vi.stubGlobal('fetch', fetchMock);

    const response = await run(pathname);
    expect(response.status).toBe(404);
    expect(await response.text()).toContain('404');
    expect(response.headers.get('x-middleware-next')).toBeNull();
    const [url, init] = fetchMock.mock.calls[1] as [URL, RequestInit];
    expect(url.toString()).toBe(`https://tillsamanas.test${target}`);
    expect((init.headers as Record<string, string>)[RENDER_HEADER]).toBe('1');
  });

  it.each(['/events/bad%20id', '/en/events/evt%2F..', '/sv/events/..%2Fetc', '/events/%E0%A4%A'])(
    'serves the unsafe event id %s as a 404 without asking the API',
    async (pathname) => {
      const fetchMock = vi.fn().mockResolvedValue(htmlResponse());
      vi.stubGlobal('fetch', fetchMock);

      const response = await run(pathname);
      expect(response.status).toBe(404);
      // Only the self-render of the localized 404 document is fetched.
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(String(fetchMock.mock.calls[0][0])).toContain('/not-found');
    }
  );

  it('falls back to the public API URL and then to the local default for the event check', async () => {
    vi.stubEnv('API_INTERNAL_URL', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://public.example/api/v1/');
    const publicFetch = vi.fn().mockResolvedValue(apiEvent());
    vi.stubGlobal('fetch', publicFetch);
    const first = await run('/events/evt-1');
    expect(first.headers.get('x-middleware-next')).toBe('1');
    expect(publicFetch.mock.calls[0][0]).toBe('https://public.example/api/v1/events/evt-1');

    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    const localFetch = vi.fn().mockResolvedValue(apiEvent());
    vi.stubGlobal('fetch', localFetch);
    const second = await run('/events/evt-1');
    expect(second.headers.get('x-middleware-next')).toBe('1');
    expect(localFetch.mock.calls[0][0]).toBe('http://localhost:4000/api/v1/events/evt-1');
  });

  it.each([
    ['HTTP 500', () => new Response('oops', { status: 500 })],
    ['a network failure', () => Promise.reject(new Error('connect ECONNREFUSED'))],
    ['a malformed envelope', () => new Response(JSON.stringify({ success: false }), { status: 200 })],
    ['an unexpected payload', () => new Response(JSON.stringify({ success: true, data: null }), { status: 200 })],
    ['a non-object payload', () => new Response(JSON.stringify({ success: true, data: [] }), { status: 200 })],
  ])('lets the event page render its error boundary on %s instead of a false 404', async (_label, answer) => {
    const fetchMock = vi.fn().mockImplementationOnce(answer);
    vi.stubGlobal('fetch', fetchMock);

    const response = await run('/en/events/evt-1');
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(response.headers.get('x-middleware-request-x-tillsamanas-locale')).toBe('en');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rewrites an IndexNow key file to the runtime key route', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await run('/abc12345-key.txt');
    expect(response.headers.get('x-middleware-rewrite')).toBe(
      'https://tillsamanas.test/indexnow-key?key=abc12345-key'
    );
    expect(response.headers.get('x-middleware-request-x-tillsamanas-indexnow')).toBe('1');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lets only the marked IndexNow key rewrite reach its route', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const internal = await run('/indexnow-key?key=abc12345-key', {
      headers: { 'x-tillsamanas-indexnow': '1' },
    });
    expect(internal.headers.get('x-middleware-next')).toBe('1');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['/.well-known/apple-app-site-association', '/.well-known/assetlinks.json'])(
    'lets the app association file %s answer itself',
    async (pathname) => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const response = await run(pathname);
      expect(response.headers.get('x-middleware-next')).toBe('1');
      expect(response.status).toBe(200);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it('lets the env-gated flow document route decide its response', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await run('/userflow');
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lets the dev-only icon gallery through outside production', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await run('/dev/icons');
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('serves the icon gallery as an unknown URL in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const fetchMock = vi.fn().mockResolvedValue(htmlResponse());
    vi.stubGlobal('fetch', fetchMock);

    const response = await run('/dev/icons');
    const [url] = fetchMock.mock.calls[0] as [URL];
    expect(url.toString()).toBe('https://tillsamanas.test/not-found');
    expect(response.status).toBe(404);
  });

  it.each(['/not-found', '/en/not-found', '/sv/not-found'])(
    'lets the internal render pass through for %s',
    async (pathname) => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const response = await run(pathname, { render: true });
      expect(response.headers.get('x-middleware-next')).toBe('1');
      expect(response.headers.get('x-middleware-rewrite')).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['/not-found', '/not-found'],
    ['/en/not-found', '/en/not-found'],
    ['/sv/not-found', '/sv/not-found'],
    ['/unknown', '/not-found'],
    ['/en/unknown', '/en/not-found'],
    ['/sv/unknown/deeper', '/sv/not-found'],
    ['/en/events/evt-1/extra', '/en/not-found'],
    ['/en/account-deletion/extra', '/en/not-found'],
    ['/de/events', '/not-found'],
    ['/cities/paris', '/not-found'],
    ['/en/cities/paris', '/en/not-found'],
    ['/sv/cities/stockholm/extra', '/sv/not-found'],
    ['/cities', '/not-found'],
    ['/guides/paris', '/not-found'],
    ['/en/guides/paris', '/en/not-found'],
    ['/sv/guides/fika-planning/extra', '/sv/not-found'],
    ['/short.txt', '/not-found'],
    ['/indexnow-key', '/not-found'],
  ])('serves %s as a real 404 with the localized document', async (pathname, target) => {
    const fetchMock = vi.fn().mockResolvedValue(htmlResponse());
    vi.stubGlobal('fetch', fetchMock);

    const response = await run(pathname);
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe(`https://tillsamanas.test${target}`);
    expect((init.headers as Record<string, string>)[RENDER_HEADER]).toBe('1');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await response.text()).toContain('404');
    expect(response.headers.get('x-middleware-rewrite')).toBeNull();
    expect(response.headers.get('x-middleware-next')).toBeNull();
  });

  it.each([
    ['/fa', '/'],
    ['/fa/events', '/events'],
    ['/fa/chat?x=1', '/chat?x=1'],
  ])('redirects the guessed prefix %s to %s', async (pathname, target) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await run(pathname);
    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(`https://tillsamanas.test${target}`);
    expect(response.headers.get('x-middleware-next')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards the document cache policy so a shared cache cannot reuse it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        htmlResponse('<html></html>', {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'private, no-cache, no-store, max-age=0, must-revalidate',
        })
      )
    );

    const response = await run('/en/unknown');
    expect(response.headers.get('cache-control')).toBe(
      'private, no-cache, no-store, max-age=0, must-revalidate'
    );
  });

  it('defaults the content type when the rendered page has none', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(new Uint8Array([60, 104, 116, 109, 108, 62]), { status: 200 }))
    );

    const response = await run('/nope');
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
  });

  it('answers HEAD without a body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(htmlResponse()));

    const response = await run('/en/unknown', { method: 'HEAD' });
    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
  });

  it('falls back to the rewrite when the self-render times out', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('The operation timed out', 'TimeoutError'))
    );
    const response = await run('/en/unknown');
    expect(response.headers.get('x-middleware-rewrite')).toBe(
      'https://tillsamanas.test/en/not-found'
    );
  });

  it('falls back to the rewrite when the app cannot render its own 404 page', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED')));
    const broken = await run('/en/unknown');
    expect(broken.headers.get('x-middleware-rewrite')).toBe('https://tillsamanas.test/en/not-found');

    // A non-2xx answer from the 404 route is a failure too, not a 200 body.
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 500 })));
    const failed = await run('/unknown');
    expect(failed.headers.get('x-middleware-rewrite')).toBe('https://tillsamanas.test/not-found');
  });

  it('matches pages but excludes framework, assets and files by extension', () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test('/events')).toBe(true);
    expect(matcher.test('/en/unknown')).toBe(true);
    expect(matcher.test('/en/events.html')).toBe(true);
    expect(matcher.test('/_next/static/chunk.js')).toBe(false);
    expect(matcher.test('/assets/logo.svg')).toBe(false);
    expect(matcher.test('/og/events/evt-1/en')).toBe(false);
    expect(matcher.test('/favicon.ico')).toBe(false);
    expect(matcher.test('/robots.txt')).toBe(false);
    expect(matcher.test('/sitemap.xml')).toBe(false);
    expect(matcher.test('/feed.xml')).toBe(true);
    expect(matcher.test('/manifest.webmanifest')).toBe(false);
    expect(matcher.test('/photo.png')).toBe(false);
    expect(matcher.test('/download.pdf')).toBe(false);
    // A page URL that ends in a data suffix is a page, not an asset.
    expect(matcher.test('/en/anything.json')).toBe(true);
    expect(matcher.test('/en/notes.txt')).toBe(true);
    expect(matcher.test('/abc12345-key.txt')).toBe(true);
  });
});
