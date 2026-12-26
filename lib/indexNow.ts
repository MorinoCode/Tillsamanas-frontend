/** Shared contract between the IndexNow key route and the middleware rewrite. */
export const INDEXNOW_ROUTE_PATH = '/indexnow-key';
export const INDEXNOW_REWRITE_HEADER = 'x-tillsamanas-indexnow';
export const INDEXNOW_REWRITE_VALUE = '1';
const INDEXNOW_KEY_FILE = /^\/([A-Za-z0-9-]{8,128})\.txt$/;

/** The key from a root-level `/<key>.txt` path, or null for any other path. */
export function indexNowKeyFromPath(pathname: string): string | null {
  return INDEXNOW_KEY_FILE.exec(pathname)?.[1] ?? null;
}
