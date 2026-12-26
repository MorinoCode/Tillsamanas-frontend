import { AuthTransportError } from './errors';
import { asRecordOrNull } from './parse';

const TRANSPORT_CAPABILITY_PATH = '/auth/capabilities';

/** The refresh transport the running API actually enforces. */
export type RefreshTransport = 'cookie' | 'body';

export function parsedTransport(value: string | undefined): RefreshTransport | null {
  const normalized = (value || '').trim().toLowerCase();
  if (normalized === 'cookie' || normalized === 'body') return normalized;
  return null;
}

const EXPECTED_TRANSPORT = parsedTransport(process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT);

/**
 * Reads the API's enforced refresh policy once per page load. A failure is
 * surfaced to the caller instead of falling back to body tokens, because
 * guessing would leave a cookie deployment silently signed out.
 */
export async function resolveRefreshTransport(params: {
  apiBase: string;
  timeoutMs: number;
  fetchApi: (path: string, init: RequestInit) => Promise<Response>;
}): Promise<RefreshTransport> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), params.timeoutMs);
  try {
    const res = await params.fetchApi(TRANSPORT_CAPABILITY_PATH, {
      method: 'GET',
      // Discovery itself must not require Access-Control-Allow-Credentials:
      // the API answers this from its own flag, so a mismatch can be read and
      // reported instead of a generic CORS failure.
      credentials: 'omit',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new AuthTransportError(
        'unavailable',
        `The API's auth capability check returned HTTP ${res.status}; sign-in is blocked rather than guessing where the refresh token lives.`
      );
    }
    const json = asRecordOrNull(await res.json().catch(() => null));
    const data = asRecordOrNull(json?.data);
    const transport = parsedTransport(
      typeof data?.refreshTransport === 'string' ? data.refreshTransport : undefined
    );
    if (!transport) {
      throw new AuthTransportError(
        'invalid-policy',
        'The API returned an unusable refresh-transport capability; sign-in is blocked until its deployment is fixed.'
      );
    }

    if (EXPECTED_TRANSPORT && EXPECTED_TRANSPORT !== transport) {
      throw new AuthTransportError(
        'mismatch',
        `This web build expects ${EXPECTED_TRANSPORT} refresh, but the running API uses ${transport}. The deployment is mismatched; fix the API/web pair before signing in.`
      );
    }

    if (transport === 'cookie') {
      const cookie = asRecordOrNull(data?.cookie);
      if (
        !cookie ||
        typeof cookie.name !== 'string' ||
        !cookie.name ||
        typeof cookie.path !== 'string' ||
        !cookie.path.startsWith('/') ||
        String(cookie.sameSite).toLowerCase() !== 'strict' ||
        cookie.secure !== true ||
        cookie.httpOnly !== true
      ) {
        throw new AuthTransportError(
          'invalid-policy',
          'The API advertises cookie refresh without the required SameSite=Strict, Secure, HttpOnly attributes; refusing to start a broken session.'
        );
      }

      const sameOrigin =
        typeof window !== 'undefined' && new URL(params.apiBase).origin === window.location.origin;
      const cors = asRecordOrNull(data?.cors);
      if (cors?.credentials !== true) {
        throw new AuthTransportError(
          'cors',
          'The API enforces cookie refresh but does not allow credentialed CORS; the browser would drop every refresh response. Enable credentials in CORS_ORIGIN or disable cookie mode.'
        );
      }
      if (!sameOrigin && cors?.requestOriginAllowed !== true) {
        throw new AuthTransportError(
          'cors',
          `The API does not allow the web origin ${window.location.origin} in CORS_ORIGIN; cookie-mode requests would be rejected by the browser.`
        );
      }
    }

    return transport;
  } catch (error) {
    if (error instanceof AuthTransportError) throw error;
    const message = `Could not read the API auth capability at ${params.apiBase}${TRANSPORT_CAPABILITY_PATH}: ${(error as Error).message}. Check the API origin and credentialed CORS before retrying.`;
    throw new AuthTransportError('unavailable', message);
  } finally {
    clearTimeout(timeout);
  }
}
