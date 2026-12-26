import {
  INDEXNOW_REWRITE_HEADER,
  INDEXNOW_REWRITE_VALUE,
} from '@/lib/indexNow';

export const dynamic = 'force-dynamic';

/**
 * IndexNow key file. The middleware rewrites `/<key>.txt` here, so search
 * engines can verify ownership of the host. The key is read at request time
 * from INDEXNOW_KEY; a direct request or a different file name answers 404.
 */
export function GET(request: Request) {
  const key = (process.env.INDEXNOW_KEY || '').trim();
  const requested = new URL(request.url).searchParams.get('key');
  if (
    request.headers.get(INDEXNOW_REWRITE_HEADER) !== INDEXNOW_REWRITE_VALUE ||
    !key ||
    requested !== key
  ) {
    return new Response('Not found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }
  return new Response(key, {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
