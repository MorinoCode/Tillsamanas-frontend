import { readFileSync } from 'node:fs';

/** @type {import('next').NextConfig} */

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Origins the browser is allowed to talk to. Derived from the same public env
// vars the client bundle uses, so a staging deployment does not have to edit a
// second list.
function originOf(value, fallback) {
  try {
    return new URL(value || fallback).origin;
  } catch {
    return fallback;
  }
}

const API_ORIGIN = originOf(process.env.NEXT_PUBLIC_API_ORIGIN, 'http://localhost:4000');
const SOCKET_ORIGIN = API_ORIGIN.replace(/^http/, 'ws');
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
// A production build served on loopback for the browser suite is still HTTP.
// `upgrade-insecure-requests` makes WebKit rewrite every asset and API call to
// https://localhost, where no TLS listener exists, so the page never hydrates.
// Only an actual loopback site URL may drop the directive: setting the local
// flag next to an HTTPS URL must not weaken a real deployment. The exception is
// resolved at build time, because Next bakes headers into the route manifest.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || '';
const SITE_IS_LOOPBACK = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(
  SITE_URL
);
const ALLOW_HTTP_LOCALHOST =
  (process.env.ALLOW_HTTP_LOCALHOST === '1' || process.env.ALLOW_LOCALHOST_SITE_URL === '1') &&
  SITE_IS_LOOPBACK;

// Browser error tracking is optional. With no DSN the CSP stays same-origin
// and lib/sentry.ts never imports the SDK. With a DSN, only its exact ingest
// origin is added to connect-src; script-src stays 'self' because the SDK is
// bundled, not loaded from a third-party tag.
const SENTRY_ORIGIN = (() => {
  const dsn = (process.env.NEXT_PUBLIC_SENTRY_DSN || '').trim();
  if (!dsn) return '';
  try {
    const url = new URL(dsn);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : '';
  } catch {
    return '';
  }
})();

// `script-src 'unsafe-inline'` is deliberate. The App Router inlines its RSC
// payload, and these pages are statically generated/ISR, so a per-request nonce
// (the usual way to drop that directive) cannot match the cached HTML. Inline
// scripts are still restricted to the document itself: no remote script origin
// is allowed, so a compromised third-party tag cannot execute here.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.unsplash.com https://plus.unsplash.com https://d8j0ntlcm91z4.cloudfront.net",
  "font-src 'self'",
  `connect-src 'self' ${API_ORIGIN} ${SOCKET_ORIGIN}${SENTRY_ORIGIN ? ` ${SENTRY_ORIGIN}` : ''}`,
  "media-src 'self' https://d8j0ntlcm91z4.cloudfront.net",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(ALLOW_HTTP_LOCALHOST ? [] : ['upgrade-insecure-requests']),
].join('; ');

const nextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: version,
  },
  // Smaller deployable server bundle: only the traced runtime is shipped.
  output: 'standalone',
  poweredByHeader: false,
  images: {
    // AVIF first, WebP next, then the original: the optimizer negotiates via
    // the Accept header, and the browser gets the smallest decodable format.
    formats: ['image/avif', 'image/webp'],
    // Optimized variants are immutable for a month; re-encoding them on every
    // request was pure CPU.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    // Only the hosts the app actually uses; the previous '**' allowed the image
    // optimizer to fetch from any origin on the internet.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'plus.unsplash.com',
      },
    ],
  },
  async headers() {
    const securityHeaders = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=(), payment=()',
      },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    ];

    // A CSP that blocks `eval` breaks the dev server's HMR runtime, so it is
    // only sent from a production build.
    if (IS_PRODUCTION) {
      securityHeaders.push({
        key: 'Content-Security-Policy',
        value: contentSecurityPolicy,
      });
    }

    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      }
    ];
  },
};

export default nextConfig;