import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/userflow/route';

describe('internal flow-map route', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is hidden by default and serves the map only with the docs flag', async () => {
    const hidden = await GET();
    expect(hidden.status).toBe(404);
    expect(await hidden.text()).toBe('Not found');

    vi.stubEnv('USERFLOW_DOC', '1');
    const shown = await GET();
    expect(shown.status).toBe(200);
    expect(shown.headers.get('content-type')).toContain('text/html');
    expect(shown.headers.get('cache-control')).toBe('no-store');
    expect(await shown.text()).toContain('data-doc-version="1.5"');
  });
});
