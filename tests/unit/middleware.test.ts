import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config, middleware } from '../../middleware';

const RENDER_HEADER = 'x-tillsamanas-404-render';

function run(pathname: string, init: { method?: string; render?: boolean } = {}) {
  return middleware(
    new NextRequest(`https://tillsamanas.test${pathname}`, {
      method: init.method ?? 'GET',
      headers: init.render ? { [RENDER_HEADER]: '1' } : undefined,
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
  });

  it.each(['/events', '/en/events', '/sv/events', '/chat', '/en/auth/login'])(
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

  it('lets the env-gated flow document route decide its response', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await run('/userflow');
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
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
    ['/de/events', '/not-found'],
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
    expect(matcher.test('/favicon.ico')).toBe(false);
    expect(matcher.test('/robots.txt')).toBe(false);
    expect(matcher.test('/sitemap.xml')).toBe(false);
    expect(matcher.test('/photo.png')).toBe(false);
    expect(matcher.test('/download.pdf')).toBe(false);
    // A page URL that ends in a data suffix is a page, not an asset.
    expect(matcher.test('/en/anything.json')).toBe(true);
    expect(matcher.test('/en/notes.txt')).toBe(true);
  });
});
