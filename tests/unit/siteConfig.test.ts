import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FALLBACK_DEV_ORIGIN,
  isLoopbackOrigin,
  normalizeSiteUrl,
} from '../../lib/siteConfig';

async function loadSiteUrl(): Promise<string> {
  vi.resetModules();
  const module = await import('../../lib/siteConfig');
  return module.SITE_URL;
}

/** Vitest runs in jsdom, so a server render is simulated with no `window`. */
function asServer() {
  vi.stubGlobal('window', undefined);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('isLoopbackOrigin', () => {
  it('detects local-only hosts', () => {
    expect(isLoopbackOrigin('http://localhost:3344')).toBe(true);
    expect(isLoopbackOrigin('http://127.0.0.1:3344')).toBe(true);
    expect(isLoopbackOrigin('http://0.0.0.0:3344')).toBe(true);
    expect(isLoopbackOrigin('http://[::1]:3344')).toBe(true);
    expect(isLoopbackOrigin('https://app.localhost')).toBe(true);
    expect(isLoopbackOrigin('https://tillsamanas.se')).toBe(false);
    expect(isLoopbackOrigin('not a url')).toBe(false);
  });
});

describe('normalizeSiteUrl', () => {
  it('accepts an http(s) origin and strips paths', () => {
    expect(normalizeSiteUrl('https://tillsamanas.se')).toBe('https://tillsamanas.se');
    expect(normalizeSiteUrl(' https://tillsamanas.se/events?x=1 ')).toBe(
      'https://tillsamanas.se'
    );
    expect(normalizeSiteUrl('http://localhost:3344/')).toBe('http://localhost:3344');
  });

  it('rejects a parsed URL that has no hostname', () => {
    const RealURL = globalThis.URL;
    class HostlessURL {
      protocol = 'https:';
      hostname = '';
      origin = '';
    }
    vi.stubGlobal('URL', HostlessURL);
    try {
      expect(normalizeSiteUrl('https://example.test')).toBeNull();
    } finally {
      vi.stubGlobal('URL', RealURL);
    }
  });

  it('rejects empty, relative and non-http values', () => {
    expect(normalizeSiteUrl(undefined)).toBeNull();
    expect(normalizeSiteUrl('   ')).toBeNull();
    expect(normalizeSiteUrl('/events')).toBeNull();
    expect(normalizeSiteUrl('ftp://tillsamanas.se')).toBeNull();
    expect(normalizeSiteUrl('not a url')).toBeNull();
  });
});

describe('SITE_URL resolution', () => {
  it('uses the configured origin', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://tillsamanas.se/events');
    await expect(loadSiteUrl()).resolves.toBe('https://tillsamanas.se');
  });

  it('falls back to localhost in development', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    await expect(loadSiteUrl()).resolves.toBe(FALLBACK_DEV_ORIGIN);
  });

  it('falls back on a server-side development run too', async () => {
    asServer();
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    await expect(loadSiteUrl()).resolves.toBe(FALLBACK_DEV_ORIGIN);
  });

  it('fails a production build with no usable origin', async () => {
    asServer();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    await expect(loadSiteUrl()).rejects.toThrow(/NEXT_PUBLIC_SITE_URL is missing or invalid/);
  });

  it('fails a production build that points at loopback', async () => {
    asServer();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3344');
    vi.stubEnv('ALLOW_LOCALHOST_SITE_URL', '');
    await expect(loadSiteUrl()).rejects.toThrow(/a loopback address/);
  });

  it('allows loopback only with the explicit local opt-in', async () => {
    asServer();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3344');
    vi.stubEnv('ALLOW_LOCALHOST_SITE_URL', '1');
    await expect(loadSiteUrl()).resolves.toBe('http://localhost:3344');
  });

  it('keeps a browser loading a local production preview alive', async () => {
    // The build already passed on the server; hydration must not throw.
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3344');
    vi.stubEnv('ALLOW_LOCALHOST_SITE_URL', '');
    await expect(loadSiteUrl()).resolves.toBe('http://localhost:3344');
  });

  it('never throws in a browser when the origin is missing', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    await expect(loadSiteUrl()).resolves.toBe(FALLBACK_DEV_ORIGIN);
  });
});
