import { appleAppSiteAssociation } from '@/lib/appAssociation';

export const dynamic = 'force-dynamic';

/**
 * Apple App Site Association file. Apple fetches it without an extension and
 * requires `application/json`. The Apple Team ID comes from APPLE_TEAM_ID at
 * request time; until it is configured the route answers 404.
 */
export function GET() {
  const body = appleAppSiteAssociation(process.env.APPLE_TEAM_ID);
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
