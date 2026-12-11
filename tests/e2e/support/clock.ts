import { expect, type APIRequestContext } from '@playwright/test';
import { CLOCK_URL } from './cookie-matrix';

/** Read the API's clock through an unauthenticated endpoint. */
export async function serverNow(request: APIRequestContext): Promise<number> {
  const probe = await request.get(CLOCK_URL);
  expect(probe.status(), 'read the API clock').toBe(200);
  const parsed = Date.parse(probe.headers()['date'] ?? '');
  if (!Number.isFinite(parsed)) throw new Error('the API clock response has no valid Date header');
  return parsed;
}
