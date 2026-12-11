import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const dynamic = 'force-dynamic';

/**
 * The interactive flow map is an internal review document. It stays off by
 * default; only the browser test sets USERFLOW_DOC=1 on the production server.
 * The flag is read at request time so a normal deployment gets a plain 404 and
 * never exposes the repository paths in the document.
 */
export async function GET() {
  if (process.env.USERFLOW_DOC !== '1') {
    return new Response('Not found', { status: 404 });
  }

  const html = await readFile(
    path.resolve(process.cwd(), '..', 'userflow.html'),
    'utf8'
  );
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}
