/**
 * One source of truth for the public origin.
 *
 * Every absolute URL the app emits (canonical links, Open Graph images,
 * hreflang alternates, the sitemap) is built from this value. When it is wrong
 * the site still renders, but crawlers and social previews are pointed at an
 * unreachable address — so a production build without a real origin fails
 * loudly instead of shipping `http://localhost:3344`.
 */

export const FALLBACK_DEV_ORIGIN = 'http://localhost:3344';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1']);

/** A host that only resolves on the machine that built the bundle. */
export function isLoopbackOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return LOOPBACK_HOSTS.has(hostname) || hostname.endsWith('.localhost');
  } catch {
    return false;
  }
}

/** Accepts `https://example.se`, `https://example.se/`, `/path` only. */
export function normalizeSiteUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function resolveSiteUrl(): string {
  const configured = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  // The guards below are build-time checks. This module is also bundled into
  // client components (share metadata, event structured data), and a browser
  // loading a local production preview with a loopback origin must not throw
  // during hydration. `next build` still runs them on the server and fails
  // loudly there.
  const isServer = typeof window === 'undefined';

  if (configured) {
    // A production build pointing at loopback is the same failure as no value at
    // all: every canonical and share card would point at the builder's machine.
    // `ALLOW_LOCALHOST_SITE_URL=1` is the explicit opt-in for a local run of the
    // production build (it lives in the untracked .env.local, never in CI).
    if (
      isServer &&
      process.env.NODE_ENV === 'production' &&
      isLoopbackOrigin(configured) &&
      process.env.ALLOW_LOCALHOST_SITE_URL !== '1'
    ) {
      throw new Error(
        [
          `NEXT_PUBLIC_SITE_URL is ${configured}, a loopback address that only exists on this machine.`,
          'Set it to the public origin of the deployment (for example https://tillsamanas.se).',
          'Set ALLOW_LOCALHOST_SITE_URL=1 only for a local run of the production build.',
        ].join(' ')
      );
    }
    return configured;
  }

  // `next build` and `next start` run with NODE_ENV=production. Reaching one of
  // them without an origin means every preview card would be broken.
  if (isServer && process.env.NODE_ENV === 'production') {
    throw new Error(
      [
        'NEXT_PUBLIC_SITE_URL is missing or invalid.',
        'Set it to the public origin of the deployment (for example https://tillsamanas.se),',
        'not a path. It is used for canonical URLs, Open Graph tags and the sitemap.',
      ].join(' ')
    );
  }

  return FALLBACK_DEV_ORIGIN;
}

export const SITE_URL = resolveSiteUrl();

/** Registered company name shown in the footer copyright and Organization schema. */
export const LEGAL_NAME = 'Tillsamanas AB';

/** Published inbox of the safety team: guidelines, contact page and Organization schema. */
export const SAFETY_EMAIL = 'safety@tillsamanas.se';
