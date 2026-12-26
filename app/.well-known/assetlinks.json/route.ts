import { androidAssetLinks } from '@/lib/appAssociation';

export const dynamic = 'force-dynamic';

/**
 * Android Digital Asset Links file for App Links and passkeys. Fingerprints
 * come from ANDROID_CERT_SHA256 at request time (comma-separated for Play App
 * Signing plus upload/debug keys); until configured the route answers 404.
 */
export function GET() {
  const body = androidAssetLinks(process.env.ANDROID_CERT_SHA256);
  if (!body) {
    return new Response('Not found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'public, max-age=3600',
    },
  });
}
