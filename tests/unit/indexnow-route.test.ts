import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/indexnow-key/route';

function keyRequest(key: string | null, marker: string | null = '1') {
  const url = new URL('https://tillsamanas.test/indexnow-key');
  if (key !== null) url.searchParams.set('key', key);
  return new Request(url, {
    headers: marker === null ? undefined : { 'x-tillsamanas-indexnow': marker },
  });
}

describe('IndexNow key route', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('serves the configured key only for its own file name and rewrite marker', async () => {
    vi.stubEnv('INDEXNOW_KEY', '  abc12345-key  ');
    const ok = await GET(keyRequest('abc12345-key'));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(ok.headers.get('cache-control')).toBe('public, max-age=3600');
    await expect(ok.text()).resolves.toBe('abc12345-key');

    for (const denied of [
      keyRequest('other-key'),
      keyRequest(null),
      keyRequest('abc12345-key', null),
      keyRequest('abc12345-key', '0'),
    ]) {
      const res = await GET(denied);
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
      expect(res.headers.get('cache-control')).toBe('no-store');
      await expect(res.text()).resolves.toBe('Not found');
    }
  });

  it('answers 404 when no key is configured', async () => {
    vi.stubEnv('INDEXNOW_KEY', '');
    const res = await GET(keyRequest('abc12345-key'));
    expect(res.status).toBe(404);
    await expect(res.text()).resolves.toBe('Not found');
  });
});
