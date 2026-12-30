import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  captureEvent: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => sentry);

describe('client Sentry adapter', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('does nothing without a DSN', async () => {
    const sentryModule = await import('@/lib/sentry');
    expect(sentryModule.clientErrorTrackingEnabled).toBe(false);
    sentryModule.initClientSentry();
    sentryModule.captureClientException(new Error('early render'));
    sentryModule.reportWebVital({ name: 'LCP', value: 9000 });
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
    expect(sentry.captureEvent).not.toHaveBeenCalled();
  });

  it('initializes lazily, scrubs errors and reports only breached vitals', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://key@sentry.example/1');
    vi.stubEnv('NEXT_PUBLIC_SENTRY_ENVIRONMENT', 'test');
    const sentryModule = await import('@/lib/sentry');
    expect(sentryModule.clientErrorTrackingEnabled).toBe(true);

    sentryModule.initClientSentry();
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalledTimes(1));
    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: 'https://key@sentry.example/1',
        environment: 'test',
        tracesSampleRate: 0,
      })
    );
    const options = sentry.init.mock.calls[0][0] as {
      beforeSend: (event: { message?: string }) => unknown;
    };
    expect(options.beforeSend({ message: 'safe' })).toBeTruthy();

    sentryModule.captureClientException(new Error('boom'));
    await vi.waitFor(() => expect(sentry.captureException).toHaveBeenCalled());

    sentryModule.reportWebVital({ name: 'LCP', value: 2501 });
    sentryModule.reportWebVital({ name: 'CLS', value: 0.2 });
    sentryModule.reportWebVital({ name: 'LCP', value: 2500 });
    sentryModule.reportWebVital({ name: 'FCP', value: 9999 });
    sentryModule.reportWebVital({ name: 'INP', value: Number.NaN });
    await vi.waitFor(() => expect(sentry.captureEvent).toHaveBeenCalledTimes(2));
    expect(sentry.captureEvent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        message: 'web-vital-budget-exceeded',
        tags: { metric: 'LCP' },
        measurements: { LCP: { value: 2501, unit: 'millisecond' } },
      })
    );
    expect(sentry.captureEvent).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        measurements: { CLS: { value: 0.2, unit: 'none' } },
      })
    );
  });

  it('recovers from a failed chunk load and swallows late capture failures', async () => {
    vi.resetModules();
    vi.doMock('@sentry/nextjs', () => {
      throw new Error('chunk unavailable');
    });
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://key@sentry.example/1');
    try {
      const sentryModule = await import('@/lib/sentry');
      sentryModule.initClientSentry();
      sentryModule.captureClientException(new Error('early'));
      sentryModule.reportWebVital({ name: 'LCP', value: 9000 });
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(sentry.init).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock('@sentry/nextjs');
      vi.resetModules();
    }
  });
});

describe('serverApi initial events', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('maps initial events and falls back to attendee length', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          { id: 'e1', title: 'Fika', startsAt: '2026-12-12T14:00:00.000Z', isDemo: false, attendees: [{ id: 'a1' }, { id: 'a2' }] },
          { id: 'e2', title: 'Walk', startsAt: '2026-12-13T14:00:00.000Z', isDemo: false, attendeeCount: 7 },
          { id: 'e3', title: 'Concert', startsAt: '2026-12-14T14:00:00.000Z', isDemo: false },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { getInitialEvents } = await import('@/lib/serverApi');
    const events = await getInitialEvents();
    expect(events).toHaveLength(3);
    expect(events[0]).toMatchObject({ id: 'e1', isGoing: false, attendeeCount: 2 });
    expect(events[1]).toMatchObject({ id: 'e2', attendeeCount: 7 });
    expect(events[2]).toMatchObject({ id: 'e3', attendeeCount: 0 });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.tillsamanas.test/api/v1/events?limit=100',
      expect.objectContaining({ next: { revalidate: 60 } })
    );
  });

  it('returns an empty seed when the response is not ok or malformed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: null }) });
    vi.stubGlobal('fetch', fetchMock);
    const { getInitialEvents } = await import('@/lib/serverApi');
    expect(await getInitialEvents()).toEqual([]);
    expect(await getInitialEvents()).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('HTTP 503');
  });

  it('reads the home cards and drops them all when one is malformed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const text = { title: 'Fika', buttonLabel: 'Open', stats: [{ value: '20 kr' }] };
    const card = {
      id: 'c1',
      imageUrl: '/a.jpg',
      linkUrl: '/events',
      content: { fa: text, sv: text, en: { ...text, subtitle: 'Stockholm', description: 'Cosy' } },
    };
    const respond = (data: unknown) => ({ ok: true, json: async () => ({ data }) });
    const fetchMock = vi.fn().mockResolvedValueOnce(respond([card]));
    vi.stubGlobal('fetch', fetchMock);
    const { getHomeCards } = await import('@/lib/serverApi');
    const [mapped] = await getHomeCards();
    expect(mapped.content.sv).toEqual({
      title: 'Fika',
      subtitle: '',
      description: '',
      buttonLabel: 'Open',
      stats: [{ value: '20 kr', label: '' }],
    });
    expect(mapped.content.en.subtitle).toBe('Stockholm');

    for (const linkUrl of ['javascript:alert(1)', '//evil.test', '/\\\\evil.test']) {
      fetchMock.mockResolvedValueOnce(respond([card, { ...card, linkUrl }]));
      expect(await getHomeCards()).toEqual([]);
    }
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => null });
    expect(await getHomeCards()).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('picks twelve different home members and drops them all when one is malformed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const text = { name: 'Sara', city: 'Uppsala', interests: ['Poetry'] };
    const member = (id: string) => ({
      id,
      imageUrl: '/a.jpg',
      age: null,
      content: { fa: text, sv: text, en: { ...text, bio: 'Fika' } },
    });
    const respond = (data: unknown) => ({ ok: true, json: async () => ({ data }) });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { getHomeMembers } = await import('@/lib/serverApi');

    const ids = Array.from({ length: 15 }, (_, index) => `p${index}`);
    fetchMock.mockResolvedValueOnce(respond(ids.map(member)));
    const picked = await getHomeMembers();
    expect(new Set(picked.map(({ id }) => id)).size).toBe(12);
    expect(picked.every(({ id }) => ids.includes(id))).toBe(true);
    expect(picked[0].content.sv).toEqual({ ...text, bio: '' });
    expect(picked[0].age).toBeNull();

    fetchMock.mockResolvedValueOnce(respond([{ ...member('a'), age: 31 }]));
    expect((await getHomeMembers())[0].age).toBe(31);
    fetchMock.mockResolvedValueOnce(respond([member('a'), { ...member('b'), content: { fa: text } }]));
    expect(await getHomeMembers()).toEqual([]);
  });

  it('falls back from the internal URL to the public API and then localhost', async () => {
    vi.stubEnv('API_INTERNAL_URL', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://public.example.test/api/v1');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const { getInitialEvents } = await import('@/lib/serverApi');
      await getInitialEvents();
      expect(fetchMock).toHaveBeenLastCalledWith(
        'https://public.example.test/api/v1/events?limit=100',
        expect.any(Object)
      );

      vi.stubEnv('NEXT_PUBLIC_API_URL', '');
      vi.resetModules();
      const local = await import('@/lib/serverApi');
      await local.getInitialEvents();
      expect(fetchMock).toHaveBeenLastCalledWith(
        'http://localhost:4000/api/v1/events?limit=100',
        expect.any(Object)
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('warns only once across repeated network failures', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
    const { getInitialEvents } = await import('@/lib/serverApi');
    expect(await getInitialEvents()).toEqual([]);
    expect(await getInitialEvents()).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('down');
  });
});
