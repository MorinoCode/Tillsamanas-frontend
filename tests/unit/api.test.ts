import { beforeEach, describe, expect, it, vi } from 'vitest';

type FetchCall = { url: string; init: any };

const fetchMock = vi.fn();

/** Minimal BroadcastChannel: the test drives delivery to the other "tab". */
class FakeChannel {
  static instances: FakeChannel[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  messages: unknown[] = [];
  name: string;
  constructor(name: string) {
    this.name = name;
    FakeChannel.instances.push(this);
  }
  postMessage(data: unknown) {
    this.messages.push(data);
  }
  emit(data: unknown) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

function response(
  status: number,
  body: unknown,
  headers: Record<string, string> = {}
) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    blob: async () => new Blob(['payload']),
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
  };
}

async function loadApi() {
  vi.resetModules();
  delete process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT;
  const module = await import('../../lib/api');
  // Body mode is injected explicitly in unit tests; production resolves it
  // from the API capability and never guesses.
  return new module.ApiService(false);
}

async function loadCookieApi() {
  vi.resetModules();
  delete process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT;
  const module = await import('../../lib/api');
  return new module.ApiService(true);
}

async function loadRuntimeApi(
  options: { expect?: 'cookie' | 'body'; apiUrl?: string } = {}
): Promise<import('../../lib/api').ApiService> {
  vi.resetModules();
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (options.expect) process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT = options.expect;
  else delete process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT;
  if (options.apiUrl) process.env.NEXT_PUBLIC_API_URL = options.apiUrl;
  const module = await import('../../lib/api');
  delete process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT;
  process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  return new module.ApiService();
}

const COOKIE_CAPABILITY = {
  success: true,
  data: {
    refreshTransport: 'cookie',
    cookie: {
      name: 'tills_refresh',
      path: '/api/v1/auth',
      sameSite: 'Strict',
      secure: true,
      httpOnly: true,
    },
    cors: { credentials: true, requestOriginAllowed: true, allowedOrigins: [] },
  },
};

const BODY_CAPABILITY = {
  success: true,
  data: {
    refreshTransport: 'body',
    cookie: null,
    cors: { credentials: false, requestOriginAllowed: false, allowedOrigins: [] },
  },
};

function calls(): FetchCall[] {
  return fetchMock.mock.calls.map(([url, init]) => ({ url: String(url), init }));
}

const userRow = {
  id: 'u1',
  name: 'Sara',
  isVerified: true,
  age: '31',
  photos: '["a.jpg"]',
  languages: ' fa, sv ',
  interests: 'music,,fika',
};

describe('api client', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
  });

  describe('tokens', () => {
    it('rejects a member or event response that lost a required field', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      // A renamed id (or a missing one) must not become a User with
      // `undefined` identity fields.
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { name: 'Sara' } })
      );
      await expect(api.getMe()).resolves.toBeNull();
      expect(log).toHaveBeenCalledWith(expect.stringContaining('data.id'));

      // The title was renamed or removed: the feed cannot render the card, so
      // it reports a failed load instead of emitting an undefined title.
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: [{ id: 'e1', startsAt: '2026-12-12T14:00:00.000Z', isDemo: false }],
        })
      );
      await expect(api.getEvents()).resolves.toBeNull();
      expect(log).toHaveBeenCalledWith(expect.stringContaining('data[0].title'));

      // The same shapes pass once their required fields are present.
      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: userRow }));
      await expect(api.getMe()).resolves.toMatchObject({ id: 'u1', name: 'Sara' });
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: [{ id: 'e1', title: 'Fika', startsAt: '2026-12-12T14:00:00.000Z', isDemo: false }],
        })
      );
      await expect(api.getEvents()).resolves.toMatchObject([{ id: 'e1', title: 'Fika' }]);
    });

    it('stores and clears both tokens and notifies the socket listener', async () => {
      const api = await loadApi();
      const listener = vi.fn();
      api.onTokenChange(listener);
      api.setTokens('access', 'refresh');
      expect(api.getToken()).toBe('access');
      expect(localStorage.getItem('tills_token')).toBe('access');
      expect(localStorage.getItem('tills_refresh')).toBe('refresh');
      expect(listener).toHaveBeenLastCalledWith('access', 'session');

      api.setToken('next');
      expect(localStorage.getItem('tills_refresh')).toBe('refresh');
      expect(listener).toHaveBeenLastCalledWith('next', 'session');

      api.setTokens(null, null);
      expect(api.getToken()).toBeNull();
      expect(localStorage.getItem('tills_token')).toBeNull();
      expect(localStorage.getItem('tills_refresh')).toBeNull();

      api.onTokenChange(null);
      api.setTokens('later', null);
      expect(listener).toHaveBeenCalledTimes(3);
    });

    it('restores a session from localStorage on construction', async () => {
      localStorage.setItem('tills_token', 'stored');
      localStorage.setItem('tills_refresh', 'stored-refresh');
      const api = await loadApi();
      expect(api.getToken()).toBe('stored');
    });

    it('ends a body-token tab when a sibling removes the shared access key', async () => {
      const api = await loadApi();
      const ended = vi.fn();
      api.onSessionEnded(ended);
      api.setTokens('access', 'refresh');

      window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: null }));
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'tills_token', newValue: 'ignored' })
      );
      expect(ended).not.toHaveBeenCalled();
      expect(api.getToken()).toBe('access');

      window.dispatchEvent(new StorageEvent('storage', { key: 'tills_token', newValue: null }));
      expect(api.getToken()).toBeNull();
      expect(ended).toHaveBeenCalledTimes(1);

      api.onSessionEnded(null);
      window.dispatchEvent(new StorageEvent('storage', { key: 'tills_token', newValue: null }));
      expect(ended).toHaveBeenCalledTimes(1);
    });
  });

  describe('session probing', () => {
    it('returns null without a token and never calls the network', async () => {
      const api = await loadApi();
      await expect(api.getMe()).resolves.toBeNull();
      await expect(api.initAuth()).resolves.toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('normalises a signed-in user', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValue(response(200, { success: true, data: userRow }));
      await expect(api.getMe()).resolves.toEqual({
        ...userRow,
        // A non-numeric wire value must not leak through as a fake age.
        age: null,
        photos: ['a.jpg'],
        languages: ['fa', 'sv'],
        interests: ['music', 'fika'],
      });
      expect(api.isOnline).toBe(true);
      expect(calls()[0].init.headers.Authorization).toBe('Bearer t');
    });

    it('tolerates corrupt stored lists and a null payload', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValue(
        response(200, {
          success: true,
          data: {
            id: 'u1',
            name: 'Sara',
            isVerified: true,
            photos: 'not-json',
            languages: [],
            interests: null,
          },
        })
      );
      const user = await api.getMe();
      expect(user).toMatchObject({ photos: [], languages: [], interests: [], age: null });
    });

    it('keeps a session on a 5xx but clears it on 401', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(503, { success: false }));
      await expect(api.initAuth()).resolves.toBeNull();
      expect(api.getToken()).toBe('t');

      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.initAuth()).resolves.toBeNull();
      expect(api.getToken()).toBeNull();
    });

    it('keeps a session when a 401 is followed by a temporary refresh failure', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(503, { success: false }));
      await expect(api.initAuth()).resolves.toBeNull();
      expect(api.getToken()).toBe('t');
    });

    it('keeps a session when the network fails', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockRejectedValue(new Error('offline'));
      await expect(api.initAuth()).resolves.toBeNull();
      expect(api.getToken()).toBe('t');
    });

    it('exposes typed network and response errors at the boundary', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.request('/probe')).rejects.toMatchObject({
        name: 'ApiNetworkError',
        code: 'network',
        message: 'The API request failed: Error: offline',
      });

      const { readApiJson } = await import('../../lib/api-client/errors');
      const malformed = {
        status: 502,
        json: async () => {
          throw new SyntaxError('bad json');
        },
      } as unknown as Response;
      await expect(readApiJson(malformed)).rejects.toMatchObject({
        name: 'ApiResponseError',
        code: 'invalid-response',
        status: 502,
      });
    });

    it('returns the token and user for a live session', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValue(response(200, { success: true, data: userRow }));
      await expect(api.initAuth()).resolves.toMatchObject({ token: 't', user: { id: 'u1' } });
    });
  });

  describe('connectivity and rate limits', () => {
    it('tracks browser online/offline events and request failures after a success', async () => {
      const api = await loadApi();
      const staticOnline = api.isOnline;
      const seen: boolean[] = [];
      const connections: Array<{ online: boolean; stale: boolean }> = [];
      const unsubscribe = api.onOnlineChange((online) => seen.push(online));
      api.onConnectionChange((state) => connections.push(state));
      expect(staticOnline).toBe(true);
      expect(api.isStale).toBe(false);
      expect(seen).toEqual([true]);
      expect(connections).toEqual([{ online: true, stale: false }]);

      window.dispatchEvent(new Event('offline'));
      expect(api.isOnline).toBe(false);
      expect(api.isStale).toBe(true);
      window.dispatchEvent(new Event('online'));
      expect(api.isOnline).toBe(true);
      // Reconnected is not the same as fresh: the page still holds old data.
      expect(api.isStale).toBe(true);
      expect(connections.at(-1)).toEqual({ online: true, stale: true });

      api.setTokens('t', 'r');
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.request('/probe')).rejects.toMatchObject({ code: 'network' });
      expect(api.isOnline).toBe(false);

      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await api.request('/probe');
      expect(api.isOnline).toBe(true);
      expect(api.isStale).toBe(false);
      expect(connections.at(-1)).toEqual({ online: true, stale: false });
      expect(seen).toEqual([true, false, true, false, true]);

      unsubscribe();
      api.onOnlineChange(null)();
      api.onConnectionChange(null)();
      api.onRateLimit(null)();
    });

    it('keeps stale data flagged when the recovery request returns a server error', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      window.dispatchEvent(new Event('offline'));
      window.dispatchEvent(new Event('online'));
      expect(api.isStale).toBe(true);

      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await api.request('/users/nearby');
      expect(api.isOnline).toBe(true);
      expect(api.isStale).toBe(true);

      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await api.request('/users/nearby');
      expect(api.isStale).toBe(false);
    });

    it('allows chat and invite requests to retry and recover after an offline blip', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      api.isOnline = false;
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getConversations()).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.sendMessage('c1', 'hello')).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getInvites()).resolves.toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(4);

      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: [] }));
      await expect(api.getConversations()).resolves.toEqual([]);
      expect(api.isOnline).toBe(true);
    });

    it('defaults to online when the browser has no navigator', async () => {
      vi.stubGlobal('window', undefined);
      vi.stubGlobal('navigator', undefined);
      const api = await loadApi();
      expect(api.isOnline).toBe(true);
      vi.unstubAllGlobals();
    });

    it('reports a 429 with Retry-After and clears it only after the same path succeeds', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      const seen: Array<{ retryAfterSeconds: number } | null> = [];
      api.onRateLimit((limit) => seen.push(limit));
      expect(seen).toEqual([null]);

      fetchMock.mockResolvedValueOnce(response(429, { success: false }, { 'retry-after': '7' }));
      await api.request('/users/nearby?limit=60');
      expect(seen.at(-1)).toEqual({ retryAfterSeconds: 7 });

      // A healthy request to another endpoint must not hide a blocked list.
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await api.request('/events');
      expect(seen.at(-1)).toEqual({ retryAfterSeconds: 7 });

      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await api.request('/users/nearby?limit=1');
      expect(seen.at(-1)).toEqual({ retryAfterSeconds: 7 });

      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await api.request('/users/nearby?limit=1');
      expect(seen.at(-1)).toBeNull();
      api.onRateLimit(null);
    });

    it('parses date, zero and unusable Retry-After values safely', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      const rates: Array<{ retryAfterSeconds: number } | null> = [];
      api.onRateLimit((limit) => rates.push(limit));

      fetchMock.mockResolvedValueOnce(
        response(429, { success: false }, { 'retry-after': new Date(Date.now() + 5_000).toUTCString() })
      );
      await api.request('/five-seconds');
      expect(rates.at(-1)?.retryAfterSeconds).toBeGreaterThanOrEqual(4);

      fetchMock.mockResolvedValueOnce(
        response(429, { success: false }, { 'retry-after': '0' })
      );
      await api.request('/zero');
      expect(rates.at(-1)).toEqual({ retryAfterSeconds: 1 });

      fetchMock.mockResolvedValueOnce(
        response(429, { success: false }, { 'retry-after': '9999' })
      );
      await api.request('/huge');
      expect(rates.at(-1)).toEqual({ retryAfterSeconds: 300 });

      fetchMock.mockResolvedValueOnce(
        response(429, { success: false }, { 'retry-after': 'not-a-date' })
      );
      await api.request('/garbage');
      expect(rates.at(-1)).toEqual({ retryAfterSeconds: 30 });
    });

    it('expires a rate limit after the server window', async () => {
      vi.useFakeTimers();
      try {
        const api = await loadApi();
        api.setTokens('t', 'r');
        const seen: Array<{ retryAfterSeconds: number } | null> = [];
        api.onRateLimit((limit) => seen.push(limit));
        fetchMock.mockResolvedValueOnce(
          response(429, { success: false }, { 'retry-after': '2' })
        );
        await api.request('/limited');
        expect(seen.at(-1)).toEqual({ retryAfterSeconds: 2 });
        vi.advanceTimersByTime(2_000);
        expect(seen.at(-1)).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('refresh', () => {
    it('declines a refresh when no refresh token is stored', async () => {
      const api = await loadApi();
      api.setTokens(null, null);

      await expect((api as never as { refreshAccess: () => Promise<boolean> }).refreshAccess()).resolves.toBe(
        false
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('rotates once and retries the original request', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'new', refreshToken: 'refresh-2' } })
        )
        .mockResolvedValueOnce(response(200, { success: true, data: [] }));

      await api.getEvents();
      expect(calls().map((call) => call.url)).toEqual([
        'https://api.tillsamanas.test/api/v1/events?limit=100',
        'https://api.tillsamanas.test/api/v1/auth/refresh',
        'https://api.tillsamanas.test/api/v1/events?limit=100',
      ]);
      expect(api.getToken()).toBe('new');
      expect(localStorage.getItem('tills_refresh')).toBe('refresh-2');
      expect(calls()[2].init.headers.Authorization).toBe('Bearer new');
    });

    it('shares one refresh across parallel 401s', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1');
      let eventsCalls = 0;
      fetchMock.mockImplementation(async (url: string) => {
        if (String(url).includes('/auth/refresh')) {
          return response(200, {
            success: true,
            data: { token: 'new', refreshToken: 'refresh-2' },
          });
        }
        eventsCalls += 1;
        if (eventsCalls <= 2) return response(401, { success: false });
        return response(200, { success: true, data: [] });
      });

      await Promise.all([api.getEvents(), api.getEvents()]);
      const refreshCalls = calls().filter((call) => call.url.includes('/auth/refresh'));
      expect(refreshCalls).toHaveLength(1);
      expect(api.getToken()).toBe('new');
    });

    it('clears the session when refresh is rejected or malformed', async () => {
      const api = await loadApi();
      const ended = vi.fn();
      api.onSessionEnded(ended);
      api.setTokens('old', 'refresh-1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(401, { success: false }));
      await api.getEvents();
      expect(api.getToken()).toBeNull();
      expect(ended).toHaveBeenCalledTimes(1);

      api.setTokens('old', 'refresh-1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(200, { success: true, data: {} }));
      await api.getEvents();
      expect(api.getToken()).toBeNull();
      expect(ended).toHaveBeenCalledTimes(2);
    });

    it('clears the session when refresh answers 403', async () => {
      const api = await loadApi();
      const ended = vi.fn();
      api.onSessionEnded(ended);
      api.setTokens('old', 'refresh-1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(403, { success: false }));
      await api.getEvents();
      expect(api.getToken()).toBeNull();
      expect(ended).toHaveBeenCalledTimes(1);
    });

    it('keeps the session when refresh answers a temporary server error', async () => {
      const api = await loadApi();
      const ended = vi.fn();
      api.onSessionEnded(ended);
      api.setTokens('old', 'refresh-1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(500, { success: false }));
      await api.getEvents();
      expect(api.getToken()).toBe('old');
      expect(ended).not.toHaveBeenCalled();
    });

    it('keeps the session when refresh fails over the network', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockRejectedValueOnce(new Error('offline'));
      await api.getEvents();
      expect(api.getToken()).toBe('old');
    });
  });

  describe('authentication endpoints', () => {
    it('registers and stores the new session', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValue(
        response(201, {
          success: true,
          data: {
            token: 'new-token',
            refreshToken: 'new-refresh',
            user: userRow,
            isNewUser: true,
            emailVerificationSent: true,
          },
        })
      );
      const result = await api.register({
        email: 'a@example.test',
        password: 'password123',
        name: 'Sara',
        age: 31,
        acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
      });
      expect(result).toMatchObject({
        token: 'new-token',
        isNewUser: true,
        emailVerificationSent: true,
        user: { id: 'u1', photos: ['a.jpg'] },
      });
      expect(localStorage.getItem('tills_token')).toBe('new-token');
      expect(fetchMock.mock.calls[0][1].body).toContain('"acceptGuidelines":true');
    });

    it('returns null when registration is rejected or the network fails', async () => {
      const api = await loadApi();
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      fetchMock.mockResolvedValueOnce(response(409, { success: false }));
      await expect(
        api.register({
          email: 'a@example.test',
          password: 'password123',
          name: 'Sara',
          age: 31,
          acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
        })
      ).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(
        api.register({
          email: 'a@example.test',
          password: 'password123',
          name: 'Sara',
          age: 31,
          acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
        })
      ).resolves.toBeNull();
      expect(consoleError).toHaveBeenCalledWith('register error:', expect.any(Error));
      expect(api.getAuthError()).toMatchObject({ code: 'network' });
      consoleError.mockRestore();
    });

    it('rejects a successful envelope with no session data', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(response(200, { success: false }));
      await expect(
        api.register({
          email: 'a@example.test',
          password: 'password123',
          name: 'Sara',
          age: 31,
          acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
        })
      ).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({
        status: 200,
        code: 'invalid-response',
      });
      expect(api.getToken()).toBeNull();

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'partial-token' } })
      );
      await expect(
        api.register({
          email: 'a@example.test',
          password: 'password123',
          name: 'Sara',
          age: 31,
          acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
        })
      ).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({ status: 0, code: 'invalid-response' });
      expect(api.getToken()).toBeNull();

      fetchMock.mockResolvedValueOnce(response(200, { success: false }));
      await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({
        status: 200,
        code: 'invalid-response',
      });
      expect(api.getToken()).toBeNull();

      // A 200 envelope that claims success but omits the user is a broken
      // contract, not an unreachable server. The form must show invalid
      // credentials and no half-signed-in token.
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'partial-token' } })
      );
      await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({ status: 0, code: 'invalid-response' });
      expect(api.getToken()).toBeNull();
      expect(consoleError).toHaveBeenCalledWith('login error:', expect.any(Error));
      consoleError.mockRestore();
    });

    it('logs in and stores the session', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValue(
        response(200, {
          success: true,
          data: { token: 't', refreshToken: 'r', user: userRow },
        })
      );
      await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toMatchObject({
        token: 't',
        user: { id: 'u1' },
      });
      expect(api.getToken()).toBe('t');
    });

    it('returns null for a rejected login or a network error', async () => {
      const api = await loadApi();
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toBeNull();
      expect(consoleError).toHaveBeenCalledWith('login error:', expect.any(Error));
      expect(api.getAuthError()).toMatchObject({ code: 'network' });
      consoleError.mockRestore();
    });

    it('keeps auth failures usable when the error body is not JSON', async () => {
      const api = await loadApi();
      const badJson = (status: number) => ({
        status,
        ok: false,
        json: async () => {
          throw new Error('not json');
        },
        blob: async () => new Blob([]),
        headers: { get: () => null },
      });
      fetchMock.mockResolvedValueOnce(badJson(409));
      await expect(
        api.register({
          email: 'a@example.test',
          password: 'password123',
          name: 'Sara',
          age: 31,
          acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
        })
      ).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({ status: 409 });

      fetchMock.mockResolvedValueOnce(badJson(401));
      await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({ status: 401 });

      fetchMock.mockResolvedValueOnce(badJson(400));
      await expect(api.confirmEmailChange('t')).resolves.toBe('invalid');
    });

    it('reports a server error and a rejected resend distinctly', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(response(400, { success: false }));
      await expect(api.verifyEmail('t')).resolves.toBe('invalid');
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.verifyEmail('t')).resolves.toBe('error');
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.confirmEmailChange('t')).resolves.toBe('error');

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.resendVerification('en')).resolves.toEqual({
        sent: false,
        alreadyVerified: false,
      });
    });

    it('sends password reset and verification requests', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValue(response(200, { success: true }));
      await expect(api.forgotPassword('a@example.test', 'sv')).resolves.toBe(true);
      await expect(api.verifyEmail('token')).resolves.toBe('success');
      expect(fetchMock.mock.calls[0][1].body).toBe('{"email":"a@example.test","lang":"sv"}');

      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.forgotPassword('a@example.test', 'en')).resolves.toBe(false);
      expect(api.isRateLimited('/auth/forgot-password')).toBe(false);
      fetchMock.mockResolvedValueOnce(
        response(429, { success: false }, { 'retry-after': '12' })
      );
      await expect(api.forgotPassword('a@example.test', 'en')).resolves.toBe(false);
      expect(api.isRateLimited('/auth/forgot-password')).toBe(true);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.verifyEmail('token')).resolves.toBe('error');
    });

    it('reports reset failures with the server message', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(response(400, { success: false, message: 'Expired token' }));
      await expect(api.resetPassword('t', 'new-password')).resolves.toEqual({
        success: false,
        message: 'Expired token',
      });
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.resetPassword('t', 'new-password')).resolves.toEqual({
        success: true,
        message: undefined,
      });
      expect(api.isRateLimited('/auth/reset-password')).toBe(false);
      fetchMock.mockResolvedValueOnce(response(429, { success: false }));
      await expect(api.resetPassword('t', 'new-password')).resolves.toEqual({ success: false });
      expect(api.isRateLimited('/auth/reset-password')).toBe(true);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.resetPassword('t', 'new-password')).resolves.toEqual({ success: false });
    });

    it('maps the two-sided email-change result', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { pending: true } })
      );
      await expect(api.confirmEmailChange('t')).resolves.toBe('pending');
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { changed: true } })
      );
      await expect(api.confirmEmailChange('t')).resolves.toBe('changed');
      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
      await expect(api.confirmEmailChange('t')).resolves.toBe('invalid');
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.confirmEmailChange('t')).resolves.toBe('error');
    });

    it('starts a two-sided email change and maps every refusal', async () => {
      const api = await loadApi();
      await expect(
        api.requestEmailChange('new@example.test', 'secret', 'en')
      ).resolves.toEqual({ success: false, code: 'unavailable' });
      expect(fetchMock).not.toHaveBeenCalled();

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(
        api.requestEmailChange('New@Example.test', 'secret', 'sv')
      ).resolves.toEqual({ success: true });
      expect(fetchMock.mock.calls[0][1].body).toBe(
        '{"newEmail":"New@Example.test","currentPassword":"secret","lang":"sv"}'
      );
      expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer t');

      fetchMock.mockResolvedValueOnce(
        response(400, { success: false, message: 'Current password is incorrect' })
      );
      await expect(
        api.requestEmailChange('new@example.test', 'wrong', 'en')
      ).resolves.toEqual({ success: false, code: 'wrong_password' });

      fetchMock.mockResolvedValueOnce(
        response(400, {
          success: false,
          code: 'INVALID_CURRENT_PASSWORD',
          message: 'Current password is incorrect',
        })
      );
      await expect(
        api.requestEmailChange('new@example.test', 'wrong', 'en')
      ).resolves.toEqual({ success: false, code: 'wrong_password' });

      fetchMock.mockResolvedValueOnce(
        response(400, {
          success: false,
          message: 'Validation failed',
          errors: [{ path: ['newEmail'], message: 'Invalid email address' }],
        })
      );
      await expect(
        api.requestEmailChange('not-an-email', 'secret', 'en')
      ).resolves.toEqual({ success: false, code: 'invalid_email' });

      fetchMock.mockResolvedValueOnce(
        response(400, { success: false, errors: [] })
      );
      await expect(
        api.requestEmailChange('not-an-email', 'secret', 'en')
      ).resolves.toEqual({ success: false, code: 'wrong_password' });

      fetchMock.mockResolvedValueOnce(response(400, { success: false }));
      await expect(
        api.requestEmailChange('not-an-email', 'secret', 'en')
      ).resolves.toEqual({ success: false, code: 'wrong_password' });

      fetchMock.mockResolvedValueOnce({
        ...response(400, { success: false }),
        json: async () => {
          throw new Error('bad json');
        },
        text: async () => {
          throw new Error('bad body');
        },
      });
      await expect(
        api.requestEmailChange('not-an-email', 'secret', 'en')
      ).resolves.toEqual({ success: false, code: 'wrong_password' });

      fetchMock.mockResolvedValueOnce(response(429, { success: false }));
      await expect(
        api.requestEmailChange('new@example.test', 'secret', 'en')
      ).resolves.toEqual({ success: false, code: 'rate_limited' });

      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(
        api.requestEmailChange('new@example.test', 'secret', 'en')
      ).resolves.toEqual({ success: false, code: 'unavailable' });

      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(
        api.requestEmailChange('new@example.test', 'secret', 'en')
      ).resolves.toEqual({ success: false, code: 'unavailable' });
    });

    it('rotates the password, reports revoked sessions and maps every refusal', async () => {
      const api = await loadApi();
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
      expect(fetchMock).not.toHaveBeenCalled();

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { revokedOtherSessions: 2 } })
      );
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: true,
      });
      expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/auth\/change-password$/);
      expect(fetchMock.mock.calls[0][1].body).toBe(
        '{"currentPassword":"old","newPassword":"new-password"}'
      );
      expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer t');

      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: true,
      });

      fetchMock.mockResolvedValueOnce(
        response(400, {
          success: false,
          code: 'INVALID_CURRENT_PASSWORD',
          message: 'Current password is incorrect',
        })
      );
      await expect(api.changePassword('wrong', 'new-password')).resolves.toEqual({
        success: false,
        code: 'wrong_password',
      });

      fetchMock.mockResolvedValueOnce(
        response(400, {
          success: false,
          errors: [{ path: ['newPassword'], message: 'Too small' }],
        })
      );
      await expect(api.changePassword('old', 'short')).resolves.toEqual({
        success: false,
        code: 'invalid_password',
      });

      fetchMock.mockResolvedValueOnce(response(400, { success: false, errors: [] }));
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: false,
        code: 'wrong_password',
      });

      fetchMock.mockResolvedValueOnce(response(400, { success: false }));
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: false,
        code: 'wrong_password',
      });

      fetchMock.mockResolvedValueOnce({
        ...response(400, { success: false }),
        json: async () => {
          throw new Error('bad json');
        },
        text: async () => {
          throw new Error('bad body');
        },
      });
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: false,
        code: 'wrong_password',
      });

      fetchMock.mockResolvedValueOnce(response(429, { success: false }));
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: false,
        code: 'rate_limited',
      });

      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });

      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.changePassword('old', 'new-password')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
    });

    it('requires a token for resend, host review, guidelines and logout', async () => {
      const api = await loadApi();
      await expect(api.resendVerification('en')).resolves.toEqual({
        sent: false,
        alreadyVerified: false,
      });
      await expect(api.requestHostReview()).resolves.toEqual({ success: false });
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'expired',
      });
      await api.logout();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('handles resend and host-review responses', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(200, { success: true, sent: true }));
      await expect(api.resendVerification('fa')).resolves.toEqual({
        sent: true,
        alreadyVerified: false,
      });
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, alreadyVerified: true })
      );
      await expect(api.resendVerification('sv')).resolves.toEqual({
        sent: false,
        alreadyVerified: true,
      });
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { status: 'PENDING' } })
      );
      await expect(api.requestHostReview('please')).resolves.toEqual({
        success: true,
        message: undefined,
        status: 'PENDING',
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.resendVerification('en')).resolves.toEqual({
        sent: false,
        alreadyVerified: false,
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.requestHostReview()).resolves.toEqual({ success: false });
    });

    it('returns false when the transport cannot be resolved during logout', async () => {
      const api = await loadRuntimeApi();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.logout()).resolves.toBe(false);
    });

    it('clears the session even when server logout fails', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockRejectedValue(new Error('offline'));
      await expect(api.logout()).resolves.toBe(true);
      expect(api.getToken()).toBeNull();
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.tillsamanas.test/api/v1/auth/logout',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('events', () => {
    it('builds the server-side filter query and normalises the page', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValue(
        response(200, {
          success: true,
          data: [
            { id: 'e1', title: 'Fika', startsAt: '2026-12-12T14:00:00.000Z', isDemo: false, isGoing: true, attendeeCount: 4 },
            { id: 'e2', title: 'Walk', startsAt: '2026-12-13T14:00:00.000Z', isDemo: false, attendees: [{}, {}] },
          ],
          pagination: { nextCursor: 'next-1' },
        })
      );
      const page = await api.getEventsPage({
        q: 'fika',
        city: 'Stockholm',
        category: 'fika',
        limit: 20,
        scope: 'past',
        cursor: 'c1',
      });
      expect(page?.data[0]).toMatchObject({ isGoing: false, attendeeCount: 4 });
      expect(page?.data[1]).toMatchObject({ isGoing: false, attendeeCount: 2 });
      expect(page?.nextCursor).toBe('next-1');
      expect(calls()[0].url).toContain('q=fika');
      expect(calls()[0].url).toContain('scope=past');
      expect(calls()[0].url).toContain('cursor=c1');
      expect(calls()[0].init.headers.Authorization).toBeUndefined();
    });

    it('keeps isGoing for a signed-in feed and returns null on failure', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: [
            { id: 'e1', title: 'Fika', startsAt: '2026-12-12T14:00:00.000Z', isDemo: false, isGoing: true },
          ],
        })
      );
      await expect(api.getEvents()).resolves.toMatchObject([
        { id: 'e1', isGoing: true, attendeeCount: 0 },
      ]);
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.getEvents()).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getEvents()).resolves.toBeNull();
    });

    it('fetches one event with optional auth', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: { id: 'e1', title: 'Fika', startsAt: '2026-12-12T14:00:00.000Z', isDemo: false },
        })
      );
      await expect(api.getEventById('e1')).resolves.toMatchObject({ id: 'e1' });
      fetchMock.mockResolvedValueOnce(response(404, { success: false }));
      await expect(api.getEventById('missing')).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getEventById('e1')).resolves.toBeNull();
    });

    it('toggles an RSVP and maps the pending status', async () => {
      const api = await loadApi();
      await expect(api.toggleRsvp('e1')).resolves.toEqual({ success: false });
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: { rsvpStatus: 'PENDING', isGoing: true, attendeeCount: 5 },
        })
      );
      await expect(api.toggleRsvp('e1')).resolves.toEqual({
        success: true,
        code: undefined,
        status: 'PENDING',
        isGoing: true,
        attendeeCount: 5,
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.toggleRsvp('e1')).resolves.toEqual({ success: false });
    });

    it('approves or declines an attendee', async () => {
      const api = await loadApi();
      await expect(api.decideAttendee('e1', 'u2', true)).resolves.toEqual({ success: false });
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.decideAttendee('e1', 'u2', true, 'welcome')).resolves.toEqual({
        success: true,
        message: undefined,
      });
      expect(calls()[0].url).toContain('/approve');
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await api.decideAttendee('e1', 'u2', false);
      expect(calls()[1].url).toContain('/decline');
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.decideAttendee('e1', 'u2', true)).resolves.toEqual({ success: false });
    });

    it('creates, updates and cancels an event', async () => {
      const api = await loadApi();
      const payload = {
        title: 'Fika',
        category: 'fika',
        city: 'Stockholm',
        venue: 'Cafe',
        startsAt: '2026-12-12T14:00:00.000Z',
        priceSEK: 0,
        isFree: true,
        imageUrl: '',
        description: 'Hi',
      };
      await expect(api.createEvent(payload)).resolves.toBeNull();
      api.setTokens('t', 'r');

      fetchMock.mockResolvedValueOnce(response(201, { success: true, data: { id: 'e1' } }));
      await expect(api.createEvent(payload)).resolves.toEqual({ id: 'e1' });
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: { id: 'e2', title: 'New', startsAt: '2026-12-12T14:00:00.000Z', isDemo: false },
          notificationWarning: true,
        })
      );
      await expect(api.updateEvent('e2', { title: 'New' })).resolves.toMatchObject({
        success: true,
        event: { id: 'e2' },
        notificationWarning: true,
      });
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, notificationWarning: true })
      );
      await expect(api.cancelEvent('e2', 'rain')).resolves.toEqual({
        success: true,
        message: undefined,
        notificationWarning: true,
      });
      fetchMock.mockResolvedValueOnce(
        response(403, {
          success: false,
          message: 'Reserved category',
          code: 'EXCLUSIVE_CATEGORY_RESERVED',
        })
      );
      await expect(api.updateEvent('e2', { category: 'EXCLUSIVE' })).resolves.toEqual({
        success: false,
        message: 'Reserved category',
        code: 'EXCLUSIVE_CATEGORY_RESERVED',
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.createEvent(payload)).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.updateEvent('e2', {})).resolves.toEqual({ success: false });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.cancelEvent('e2')).resolves.toEqual({ success: false });
    });

    it('downloads the ICS in the page language with the member token and an optional filename', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(
        response(200, {}, { 'content-disposition': 'attachment; filename="event.ics"' })
      );
      await expect(api.downloadEventCalendar('e1', 'sv')).resolves.toMatchObject({
        filename: 'event.ics',
      });
      expect(fetchMock.mock.calls[0][0]).toContain('/events/e1/calendar.ics?lang=sv');
      fetchMock.mockResolvedValueOnce(response(200, {}));
      await expect(api.downloadEventCalendar('e1', 'en')).resolves.toMatchObject({
        filename: 'tillsamanas-event.ics',
      });
      expect(fetchMock.mock.calls[1][0]).toContain('/events/e1/calendar.ics?lang=en');
      fetchMock.mockResolvedValueOnce(response(404, {}));
      await expect(api.downloadEventCalendar('e1', 'fa')).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.downloadEventCalendar('e1', 'fa')).resolves.toBeNull();
    });
  });

  describe('people and invites', () => {
    it('loads nearby users and their location flag', async () => {
      const api = await loadApi();
      await expect(api.getNearbyUsers()).resolves.toBeNull();
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: [userRow], locationUnknown: true })
      );
      await expect(api.getNearbyUsers()).resolves.toMatchObject({
        locationUnknown: true,
        users: [{ id: 'u1', photos: ['a.jpg'] }],
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getNearbyUsers()).resolves.toBeNull();
    });

    it('loads received and sent invites with formatted timestamps', async () => {
      const api = await loadApi();
      await expect(api.getInvites()).resolves.toEqual({ received: [], sent: [] });

      api.setTokens('t', 'r');
      api.isOnline = true;
      fetchMock
        .mockResolvedValueOnce(
          response(200, {
            data: [
              {
                id: 'i1',
                type: 'EVENT',
                status: 'PENDING',
                sender: userRow,
                recipient: userRow,
                createdAt: '2026-11-30T12:00:00Z',
                timestamp: 'Mon',
              },
              {
                id: 'i2',
                type: 'PLAN',
                status: 'PENDING',
                createdAt: '2026-11-30T12:00:00Z',
                timestamp: 'Mon',
              },
            ],
          })
        )
        .mockResolvedValueOnce(
          response(200, {
            data: [
              {
                id: 'i3',
                type: 'PLAN',
                status: 'PENDING',
                createdAt: '2026-11-30T12:00:00Z',
                timestamp: 'Mon',
              },
            ],
          })
        );
      const invites = await api.getInvites();
      expect(invites?.received[0]).toMatchObject({ id: 'i1', timestamp: expect.any(String) });
      expect(invites?.received[0].sender).toMatchObject({ id: 'u1' });
      expect(invites?.received[1]).toMatchObject({
        id: 'i2',
        sender: undefined,
        recipient: undefined,
      });
      expect(invites?.sent[0]).toMatchObject({
        id: 'i3',
        sender: undefined,
        recipient: undefined,
      });

      fetchMock.mockResolvedValueOnce(response(200, { data: {} }));
      fetchMock.mockResolvedValueOnce(response(200, { data: [] }));
      await expect(api.getInvites()).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      fetchMock.mockResolvedValueOnce(response(200, { data: [] }));
      await expect(api.getInvites()).resolves.toBeNull();
    });

    it('sends, accepts and declines invites', async () => {
      const api = await loadApi();
      await expect(api.sendInvite({ recipientId: 'u2', type: 'PLAN' })).resolves.toEqual({
        success: false,
      });
      await expect(api.acceptInvite('i1')).resolves.toEqual({ success: false });
      await expect(api.declineInvite('i1')).resolves.toBe(false);

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(201, { success: true }));
      await expect(api.sendInvite({ recipientId: 'u2', type: 'PLAN' })).resolves.toMatchObject({
        success: true,
      });
      fetchMock.mockResolvedValueOnce(
        response(409, {
          success: false,
          code: 'INVITE_ALREADY_PENDING',
          message: 'There is already a pending invitation between you two',
        })
      );
      await expect(api.sendInvite({ recipientId: 'u2', type: 'PLAN' })).resolves.toEqual({
        success: false,
        code: 'INVITE_ALREADY_PENDING',
        message: 'There is already a pending invitation between you two',
      });
      // A refused invite can still have an unreadable body; the caller gets a
      // plain failure instead of an exception.
      fetchMock.mockResolvedValueOnce(new Response('not-json', { status: 201 }));
      await expect(api.sendInvite({ recipientId: 'u2', type: 'PLAN' })).resolves.toEqual({
        success: false,
        code: undefined,
        message: undefined,
      });
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { conversationId: 'c1' } })
      );
      await expect(api.acceptInvite('i1')).resolves.toEqual({
        success: true,
        conversationId: 'c1',
      });
      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
      await expect(api.acceptInvite('i1')).resolves.toEqual({
        success: true,
        conversationId: undefined,
      });
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.declineInvite('i1')).resolves.toBe(true);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.sendInvite({ recipientId: 'u2', type: 'PLAN' })).resolves.toEqual({
        success: false,
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.acceptInvite('i1')).resolves.toEqual({ success: false });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.declineInvite('i1')).resolves.toBe(false);
    });
  });

  describe('chat', () => {
    it('returns an empty conversation list for a guest', async () => {
      const api = await loadApi();
      await expect(api.getConversations()).resolves.toEqual([]);
      await expect(api.getMessages('c1')).resolves.toEqual([]);
      await expect(api.getMessagePage('c1')).resolves.toEqual({
        messages: [],
        hasMore: false,
        nextCursor: null,
      });
    });

    it('loads conversations only while online', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      await expect(api.getConversations()).resolves.toBeNull();
      await expect(api.getMessagePage('c1')).resolves.toBeNull();

      api.isOnline = true;
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: [
            {
              id: 'c1',
              participant: userRow,
              lastMessageTime: '2026-12-06T12:00:00Z',
            },
          ],
        })
      );
      const conversations = await api.getConversations();
      expect(conversations?.[0]).toMatchObject({
        id: 'c1',
        participant: { id: 'u1' },
        lastMessageTime: expect.any(String),
      });
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.getConversations()).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getConversations()).resolves.toBeNull();
    });

    it('loads message history and returns null instead of an empty thread on failure', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      api.isOnline = true;
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: {
            messages: [
              {
                id: 'm1',
                senderId: 'u2',
                text: 'hi',
                createdAt: '2026-12-06T12:00:00Z',
                clientMessageId: 'client-1',
                isFromCurrentUser: false,
              },
            ],
          },
        })
      );
      await expect(api.getMessages('c1')).resolves.toEqual([
        {
          id: 'm1',
          conversationId: 'c1',
          senderId: 'u2',
          text: 'hi',
          time: expect.any(String),
          createdAt: '2026-12-06T12:00:00Z',
          isFromMe: false,
          clientMessageId: 'client-1',
        },
      ]);
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.getMessages('c1')).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getMessages('c1')).resolves.toBeNull();
    });

    it('loads an older page with the cursor and keeps the pagination fields', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      api.isOnline = true;
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: {
            messages: [
              {
                id: 'm0',
                senderId: 'u2',
                text: 'older',
                createdAt: '2026-12-06T11:00:00Z',
              },
            ],
            hasMore: true,
            nextCursor: '2026-12-06T11:00:00.000Z',
          },
        })
      );
      const page = await api.getMessagePage('c1', {
        limit: 50,
        before: '2026-12-06T12:00:00.000Z',
      });
      expect(fetchMock.mock.calls[0][0]).toContain(
        '/chat/conversations/c1/messages?limit=50&before=2026-12-06T12%3A00%3A00.000Z'
      );
      expect(page).toMatchObject({
        hasMore: true,
        nextCursor: '2026-12-06T11:00:00.000Z',
      });
      expect(page?.messages[0]).toMatchObject({
        id: 'm0',
        conversationId: 'c1',
        text: 'older',
      });
    });

    it('treats a missing flag or cursor as no older history', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      api.isOnline = true;
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { messages: [] } })
      );
      await expect(api.getMessagePage('c1')).resolves.toEqual({
        messages: [],
        hasMore: false,
        nextCursor: null,
      });
      expect(fetchMock.mock.calls[0][0]).toMatch(/\/chat\/conversations\/c1\/messages\?limit=50$/);

      fetchMock.mockResolvedValueOnce(response(200, { success: false }));
      await expect(api.getMessagePage('c1')).resolves.toBeNull();
      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: 'nope' }));
      await expect(api.getMessagePage('c1')).resolves.toBeNull();
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { messages: 'nope' } })
      );
      await expect(api.getMessagePage('c1')).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getMessagePage('c1')).resolves.toBeNull();
    });

    it('sends a message with a stable client id', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      api.isOnline = true;
      fetchMock.mockResolvedValueOnce(
        response(201, {
          success: true,
          data: {
            id: 'm1',
            senderId: 'u1',
            text: 'hello',
            createdAt: '2026-12-06T12:00:00Z',
            clientMessageId: 'client-1',
          },
        })
      );
      const sent = await api.sendMessage('c1', 'hello', 'client-1');
      expect(sent).toMatchObject({
        id: 'm1',
        conversationId: 'c1',
        text: 'hello',
        isFromMe: true,
        clientMessageId: 'client-1',
      });
      expect(fetchMock.mock.calls[0][1].body).toContain('"clientMessageId":"client-1"');
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.sendMessage('c1', 'hello')).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.sendMessage('c1', 'hello')).resolves.toBeNull();
    });

    it('refuses a guest send without a request', async () => {
      const api = await loadApi();
      fetchMock.mockClear();
      await expect(api.sendMessage('c1', 'hello')).resolves.toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('keeps legacy messages without createdAt', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');
      api.isOnline = true;
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: {
            messages: [{ id: 'legacy', senderId: 'u2', text: 'old row' }],
          },
        })
      );
      const rows = (await api.getMessages('c1'))!;
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ id: 'legacy', senderId: 'u2', text: 'old row' });
      expect(Object.prototype.hasOwnProperty.call(rows[0], 'createdAt')).toBe(true);
      expect(rows[0].createdAt).toBeUndefined();
    });
  });

  describe('profile, safety and notifications', () => {
    it('updates the profile', async () => {
      const api = await loadApi();
      await expect(api.updateProfile({ name: 'New' })).resolves.toEqual({ success: false });
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: userRow })
      );
      await expect(api.updateProfile({ name: 'New' })).resolves.toMatchObject({
        success: true,
        user: { id: 'u1' },
      });
      fetchMock.mockResolvedValueOnce(response(400, { success: false }));
      await expect(api.updateProfile({})).resolves.toEqual({ success: false });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.updateProfile({})).resolves.toEqual({ success: false });
    });

    it('exports the member data with the server filename', async () => {
      const api = await loadApi();
      await expect(api.exportData()).resolves.toBeNull();
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(
        response(200, {}, { 'content-disposition': 'attachment; filename="me.json"' })
      );
      await expect(api.exportData()).resolves.toMatchObject({ filename: 'me.json' });
      fetchMock.mockResolvedValueOnce(response(200, {}));
      await expect(api.exportData()).resolves.toMatchObject({
        filename: 'tillsamanas-export.json',
      });
      fetchMock.mockResolvedValueOnce(response(403, {}));
      await expect(api.exportData()).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.exportData()).resolves.toBeNull();
    });

    it('deletes the account only on a confirmed response', async () => {
      const api = await loadApi();
      await expect(api.deleteAccount('pw')).resolves.toEqual({ success: false });
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.deleteAccount('pw', 'sv')).resolves.toEqual({ success: true });
      expect(api.getToken()).toBeNull();
      expect(fetchMock.mock.calls[0][1].body).toBe('{"password":"pw","lang":"sv"}');

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(400, { success: false, message: 'Wrong password' }));
      await expect(api.deleteAccount('pw')).resolves.toEqual({
        success: false,
        message: 'Wrong password',
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.deleteAccount('pw')).resolves.toEqual({ success: false });
    });

    it('lists active sessions and revokes one or all others', async () => {
      const api = await loadApi();
      await expect(api.getSessions()).resolves.toBeNull();
      await expect(api.revokeSession('s1')).resolves.toEqual({
        success: false,
        current: false,
      });
      await expect(api.revokeOtherSessions()).resolves.toEqual({ success: false });

      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      api.setTokens('t', 'r');
      const currentRow = {
        id: 's1',
        lastUsedAt: '2026-12-10T11:00:00.000Z',
        userAgent: 'Chrome Windows',
        current: true,
      };
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: [currentRow] })
      );
      await expect(api.getSessions()).resolves.toEqual([currentRow]);

      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: [{ ...currentRow, userAgent: '' }, { ...currentRow, id: 's2' }],
        })
      );
      await expect(api.getSessions()).resolves.toEqual([
        expect.objectContaining({ id: 's1', userAgent: null }),
        expect.objectContaining({ id: 's2' }),
      ]);

      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
      await expect(api.getSessions()).resolves.toBeNull();
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: [{ ...currentRow, id: 4 }] })
      );
      await expect(api.getSessions()).resolves.toBeNull();
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining('loading active sessions')
      );
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getSessions()).resolves.toBeNull();

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { current: false } })
      );
      await expect(api.revokeSession('s2')).resolves.toEqual({
        success: true,
        current: false,
      });
      expect(api.getToken()).toBe('t');

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { current: true } })
      );
      await expect(api.revokeSession('s1')).resolves.toEqual({
        success: true,
        current: true,
      });
      expect(api.getToken()).toBeNull();

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
      await expect(api.revokeSession('s1')).resolves.toEqual({
        success: false,
        current: false,
      });
      expect(api.getToken()).toBe('t');
      fetchMock.mockResolvedValueOnce(response(404, { success: false }));
      await expect(api.revokeSession('missing')).resolves.toEqual({
        success: false,
        current: false,
      });
      fetchMock.mockResolvedValueOnce({
        ...response(200, {}),
        json: async () => {
          throw new Error('bad json');
        },
      });
      await expect(api.revokeSession('s1')).resolves.toEqual({
        success: false,
        current: false,
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.revokeSession('s1')).resolves.toEqual({
        success: false,
        current: false,
      });

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { revoked: 2 } })
      );
      await expect(api.revokeOtherSessions()).resolves.toEqual({ success: true });
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.revokeOtherSessions()).resolves.toEqual({ success: false });
      fetchMock.mockResolvedValueOnce({
        ...response(200, {}),
        json: async () => {
          throw new Error('bad json');
        },
      });
      await expect(api.revokeOtherSessions()).resolves.toEqual({ success: false });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.revokeOtherSessions()).resolves.toEqual({ success: false });
      log.mockRestore();
    });

    it('signs out every device only after a confirmed response', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r');

      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.logoutAll()).resolves.toBe('failed');
      expect(api.getToken()).toBe('t');

      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.logoutAll()).resolves.toBe('failed');
      expect(api.getToken()).toBe('t');

      fetchMock.mockResolvedValueOnce(response(403, { success: false }));
      await expect(api.logoutAll()).resolves.toBe('failed');
      expect(api.getToken()).toBe('t');

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { revoked: 2, current: true } })
      );
      await expect(api.logoutAll()).resolves.toBe('success');
      expect(api.getToken()).toBeNull();

      // A stale access token refreshes once, then retries the revocation.
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'new', refreshToken: 'newr' } })
      );
      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: { revoked: 1 } }));
      await expect(api.logoutAll()).resolves.toBe('success');
      expect(api.getToken()).toBeNull();

      // Refresh rejected: this session is gone, but other devices are unknown.
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.logoutAll()).resolves.toBe('expired');
      expect(api.getToken()).toBeNull();

      // A refreshed but still-rejected access token is also just expired.
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'new', refreshToken: 'newr' } })
      );
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.logoutAll()).resolves.toBe('expired');
      expect(api.getToken()).toBeNull();

      // Temporary refresh failure keeps the session so a retry can finish.
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      fetchMock.mockResolvedValueOnce(response(503, { success: false }));
      await expect(api.logoutAll()).resolves.toBe('failed');
      expect(api.getToken()).toBe('t');

      // A failure after a successful refresh also keeps the fresh session.
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'new', refreshToken: 'newr' } })
      );
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.logoutAll()).resolves.toBe('failed');
      expect(api.getToken()).toBe('new');

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'new', refreshToken: 'newr' } })
      );
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.logoutAll()).resolves.toBe('failed');
      expect(api.getToken()).toBe('new');
    });

    it('accepts guidelines and returns the updated member', async () => {
      const api = await loadApi();
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'expired',
      });
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: {
            id: 'u1',
            name: 'Sara',
            isVerified: true,
            isDemo: false,
            guidelinesVersion: '2026-12-01',
          },
        })
      );
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toMatchObject({
        success: true,
        user: { id: 'u1', guidelinesVersion: '2026-12-01' },
      });

      fetchMock.mockResolvedValueOnce(response(409, { success: false, code: 'GUIDELINES_OUTDATED' }));
      await expect(api.acceptGuidelines('old')).resolves.toEqual({
        success: false,
        code: 'outdated',
      });
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'expired',
      });
      expect(api.getToken()).toBeNull();

      api.setTokens('t2', 'r2');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
      expect(api.getToken(), 'a temporary refresh failure keeps the session').toBe('t2');

      // A later 401 with no refresh credential must expire, not inherit the
      // previous temporary outcome and leave a dead session behind a dialog.
      api.setTokens('t3', null);
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'expired',
      });
      expect(api.getToken()).toBeNull();

      // A successful refresh earns exactly one more attempt. A second 401 ends
      // the session; a network drop on that attempt keeps it for a retry.
      api.setTokens('t5', 'r5');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'fresh', refreshToken: 'r6' } })
        )
        .mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'expired',
      });
      expect(api.getToken()).toBeNull();

      api.setTokens('t6', 'r7');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'fresh-2', refreshToken: 'r8' } })
        )
        .mockRejectedValueOnce(new Error('offline'));
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
      expect(api.getToken(), 'the refreshed session survives a retry failure').toBe(
        'fresh-2'
      );

      api.setTokens('t4', 'r4');
      const malformed = response(200, { success: true });
      malformed.json = async () => {
        throw new SyntaxError('bad json');
      };
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      fetchMock.mockResolvedValueOnce(malformed);
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
      consoleError.mockRestore();

      // A refresh followed by a normal retry is the ordinary expired-token
      // path; the updated member is the only success signal.
      api.setTokens('t7', 'r9');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'fresh-3', refreshToken: 'r10' } })
        )
        .mockResolvedValueOnce(
          response(200, {
            success: true,
            data: {
              id: 'u1',
              name: 'Sara',
              isVerified: true,
              guidelinesVersion: '2026-12-01',
            },
          })
        );
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toMatchObject({
        success: true,
        user: { id: 'u1', guidelinesVersion: '2026-12-01' },
      });

      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
    });

    it('blocks, unblocks and lists blocked members', async () => {
      const api = await loadApi();
      await expect(api.blockUser('u2')).resolves.toBe(false);
      await expect(api.unblockUser('u2')).resolves.toBe(false);
      await expect(api.getBlockedUsers()).resolves.toBeNull();

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(200, {}));
      await expect(api.blockUser('u2')).resolves.toBe(true);
      fetchMock.mockResolvedValueOnce(response(200, {}));
      await expect(api.unblockUser('u2')).resolves.toBe(true);
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: [{ user: userRow }] })
      );
      await expect(api.getBlockedUsers()).resolves.toEqual([
        expect.objectContaining({ id: 'u1' }),
      ]);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.blockUser('u2')).resolves.toBe(false);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.unblockUser('u2')).resolves.toBe(false);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getBlockedUsers()).resolves.toBeNull();
    });

    it('survives malformed JSON, missing tokens and unconfirmed mutations', async () => {
      const api = await loadApi();
      await expect(api.updateEvent('e1', {})).resolves.toEqual({ success: false });
      await expect(api.cancelEvent('e1')).resolves.toEqual({ success: false });
      api.setTokens('t', 'r');

      const malformed = () => ({
        ...response(200, {}),
        json: async () => {
          throw new Error('bad json');
        },
      });

      fetchMock.mockResolvedValueOnce(malformed());
      await expect(api.resetPassword('t', 'pw')).resolves.toEqual({ success: false });
      fetchMock.mockResolvedValueOnce(malformed());
      await expect(api.confirmEmailChange('t')).resolves.toBe('invalid');
      fetchMock.mockResolvedValueOnce(malformed());
      await expect(api.requestHostReview()).resolves.toEqual({
        success: false,
        message: undefined,
        status: undefined,
      });
      fetchMock.mockResolvedValueOnce(malformed());
      await expect(api.decideAttendee('e1', 'u2', true)).resolves.toEqual({ success: false });
      fetchMock.mockResolvedValueOnce(malformed());
      await expect(api.updateEvent('e1', {})).resolves.toEqual({ success: false });
      fetchMock.mockResolvedValueOnce(malformed());
      await expect(api.cancelEvent('e1')).resolves.toEqual({
        success: false,
        message: undefined,
        notificationWarning: false,
      });
      fetchMock.mockResolvedValueOnce(malformed());
      await expect(api.deleteAccount('pw')).resolves.toEqual({ success: false });
      fetchMock.mockResolvedValueOnce(malformed());
      await expect(
        api.report({ targetType: 'PROFILE', targetId: 'u2', reason: 'SPAM' })
      ).resolves.toEqual({ success: false });

      fetchMock.mockResolvedValueOnce(
        response(200, { success: false, message: 'Rejected', code: 'NOPE' })
      );
      await expect(
        api.createEvent({
          title: 'Fika',
          category: 'fika',
          city: 'Stockholm',
          venue: 'Cafe',
          startsAt: '2026-12-12T14:00:00.000Z',
          priceSEK: 0,
          isFree: true,
          imageUrl: '',
          description: 'Hi',
        })
      ).resolves.toEqual({ error: 'Rejected', code: 'NOPE' });

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: [{ user: null }] })
      );
      // An erased member has no user row. It must not become a `null` entry
      // that the profile screen later reads as a member.
      await expect(api.getBlockedUsers()).resolves.toEqual([]);

      api.isOnline = false;
      await expect(api.getMessages('c1')).resolves.toBeNull();
      api.isOnline = true;

      api.setToken('only-access');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.getMe()).resolves.toBeNull();
    });

    it('files a report', async () => {
      const api = await loadApi();
      await expect(
        api.report({ targetType: 'PROFILE', targetId: 'u2', reason: 'SPAM' })
      ).resolves.toEqual({ success: false });
      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(response(201, { success: true }));
      await expect(
        api.report({ targetType: 'PROFILE', targetId: 'u2', reason: 'SPAM', details: 'x' })
      ).resolves.toEqual({ success: true, message: undefined });
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(
        api.report({ targetType: 'PROFILE', targetId: 'u2', reason: 'SPAM' })
      ).resolves.toEqual({ success: false });
    });

    it('loads and marks notifications', async () => {
      const api = await loadApi();
      await expect(api.getNotifications()).resolves.toEqual({ items: [], unreadCount: 0 });
      await expect(api.markNotificationRead('n1')).resolves.toBe(false);
      await expect(api.markAllNotificationsRead()).resolves.toBe(false);

      api.setTokens('t', 'r');
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: [{ id: 'n1', type: 'INVITE_RECEIVED' }],
          unreadCount: 3,
        })
      );
      await expect(api.getNotifications()).resolves.toMatchObject({
        items: [{ id: 'n1', type: 'INVITE_RECEIVED' }],
        unreadCount: 3,
      });
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.markNotificationRead('n1')).resolves.toBe(true);
      fetchMock.mockResolvedValueOnce(response(200, { success: false }));
      await expect(api.markNotificationRead('n1')).resolves.toBe(false);
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.markAllNotificationsRead()).resolves.toBe(true);
      fetchMock.mockResolvedValueOnce(response(200, { success: false }));
      await expect(api.markAllNotificationsRead()).resolves.toBe(false);
      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.getNotifications()).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.getNotifications()).resolves.toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.markNotificationRead('n1')).resolves.toBe(false);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.markAllNotificationsRead()).resolves.toBe(false);
    });
  });
});

describe('api fallback branches', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
  });

  it('normalises numeric ages and null list fields', async () => {
    const api = await loadApi();
    api.setTokens('t', 'r');
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: {
          id: 'u1',
          name: 'Sara',
          isVerified: true,
          age: 31,
          photos: null,
          languages: null,
          interests: null,
        },
      })
    );
    await expect(api.getMe()).resolves.toMatchObject({
      age: 31,
      photos: [],
      languages: [],
      interests: [],
    });
  });

  it('clears the refresh token when the access token is cleared', async () => {
    const api = await loadApi();
    api.setTokens('access', 'refresh');
    api.setToken(null);
    expect(api.getToken()).toBeNull();
    expect(localStorage.getItem('tills_refresh')).toBeNull();
  });

  it('accepts token-only refresh, register and login payloads', async () => {
    const api = await loadApi();
    api.setTokens('old', 'refresh-1');
    fetchMock
      .mockResolvedValueOnce(response(401, { success: false }))
      .mockResolvedValueOnce(response(200, { success: true, data: { token: 'new' } }))
      .mockResolvedValueOnce(response(200, { success: true, data: [] }));
    await api.getEvents();
    expect(api.getToken()).toBe('new');
    expect(localStorage.getItem('tills_refresh')).toBeNull();

    fetchMock.mockResolvedValueOnce(
      response(201, { success: true, data: { token: 'register-token', user: userRow } })
    );
    await expect(
      api.register({
        email: 'a@example.test',
        password: 'password123',
        name: 'Sara',
        age: 31,
        acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
      })
    ).resolves.toMatchObject({ token: 'register-token' });
    expect(localStorage.getItem('tills_refresh')).toBeNull();

    fetchMock.mockResolvedValueOnce(
      response(200, { success: true, data: { token: 'login-token', user: userRow } })
    );
    await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toMatchObject({
      token: 'login-token',
    });
    expect(localStorage.getItem('tills_refresh')).toBeNull();
  });

  it('uses the documented fallbacks for sparse success payloads', async () => {
    const api = await loadApi();
    api.setTokens('t', 'r');
    api.isOnline = true;

    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
    await expect(api.toggleRsvp('e1')).resolves.toEqual({
      success: true,
      code: undefined,
      status: null,
      isGoing: false,
      attendeeCount: undefined,
    });

    fetchMock.mockResolvedValueOnce(response(200, { success: false }));
    await expect(
      api.createEvent({
        title: 'Fika',
        category: 'fika',
        city: 'Stockholm',
        venue: 'Cafe',
        startsAt: '2026-12-12T14:00:00.000Z',
        priceSEK: 0,
        isFree: true,
        imageUrl: '',
        description: 'Hi',
      })
    ).resolves.toEqual({ error: 'Could not create the event', code: undefined });

    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
    await expect(api.getNearbyUsers()).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: [{ id: 'c1', participant: userRow, unreadCount: 0 }],
      })
    );
    await expect(api.getConversations()).resolves.toEqual([
      expect.objectContaining({ id: 'c1', lastMessageTime: '' }),
    ]);

    fetchMock.mockResolvedValueOnce(
      response(201, {
        success: true,
        data: { id: 'm1', senderId: 'u1', text: 'hello', createdAt: '2026-12-06T12:00:00Z' },
      })
    );
    await expect(api.sendMessage('c1', 'hello', 'client-9')).resolves.toMatchObject({
      id: 'm1',
      clientMessageId: 'client-9',
    });

    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
    await expect(api.getBlockedUsers()).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: {
          messages: [
            { id: 'm2', senderId: 'u2', text: 'no client id', createdAt: '2026-12-06T12:00:00Z' },
          ],
        },
      })
    );
    await expect(api.getMessages('c1')).resolves.toEqual([
      expect.objectContaining({ id: 'm2', clientMessageId: undefined }),
    ]);

    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: [] }));
    await expect(api.getNotifications()).resolves.toEqual({ items: [], unreadCount: 0 });
  });

  it('returns null for invites while signed in but offline', async () => {
    const api = await loadApi();
    api.setTokens('t', 'r');
    await expect(api.getInvites()).resolves.toBeNull();
    await expect(api.sendMessage('c1', 'hello')).resolves.toBeNull();
  });

  it('falls back to the local API base when the public URL is empty', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    try {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.forgotPassword('a@example.test', 'en')).resolves.toBe(true);
      expect(calls()[0].url).toBe('http://localhost:4000/api/v1/auth/forgot-password');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('boots without a browser window and skips storage writes', async () => {
    vi.stubGlobal('window', undefined);
    try {
      const serverApi = await loadApi();
      serverApi.setTokens('access', 'refresh');
      serverApi.setToken(null);
      expect(serverApi.getToken()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  describe('runtime transport capability', () => {
    const ensure = (api: import('../../lib/api').ApiService) =>
      (api as never as { ensureTransport: () => Promise<'cookie' | 'body'> }).ensureTransport();

    it('resolves cookie mode from the API and removes legacy web storage', async () => {
      localStorage.setItem('tills_token', 'stale-access');
      localStorage.setItem('tills_refresh', 'stale-refresh');
      const api = await loadRuntimeApi();
      fetchMock.mockResolvedValueOnce(response(200, COOKIE_CAPABILITY));

      await expect(ensure(api)).resolves.toBe('cookie');
      expect(calls()[0].url).toBe(
        'https://api.tillsamanas.test/api/v1/auth/capabilities'
      );
      expect(calls()[0].init).toMatchObject({ credentials: 'omit', cache: 'no-store' });
      expect(localStorage.getItem('tills_token')).toBeNull();
      expect(localStorage.getItem('tills_refresh')).toBeNull();
      expect(api.getAuthTransportError()).toBeNull();

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'login-token', user: userRow } })
      );
      await api.login({ email: 'a@example.test', password: 'x' });
      expect(calls()[1].init).toMatchObject({ credentials: 'include' });
      // The resolved transport is cached: one capability probe, not one per call.
      expect(calls().filter((call) => call.url.endsWith('/capabilities'))).toHaveLength(1);
    });

    it('resolves body mode and keeps the legacy stored refresh token', async () => {
      localStorage.setItem('tills_token', 'stored-access');
      localStorage.setItem('tills_refresh', 'stored-refresh');
      const api = await loadRuntimeApi();
      fetchMock.mockResolvedValueOnce(response(200, BODY_CAPABILITY));

      await expect(ensure(api)).resolves.toBe('body');
      expect(api.getToken()).toBe('stored-access');
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: { token: 'login-token', refreshToken: 'login-refresh', user: userRow },
        })
      );
      await api.login({ email: 'a@example.test', password: 'x' });
      expect(calls()[1].init).toMatchObject({ credentials: 'same-origin' });
      expect(localStorage.getItem('tills_refresh')).toBe('login-refresh');
    });

    it('blocks a deliberate API-on/web-body mismatch and a matched assertion boots', async () => {
      const mismatched = await loadRuntimeApi({ expect: 'body' });
      fetchMock.mockResolvedValueOnce(response(200, COOKIE_CAPABILITY));
      await expect(ensure(mismatched)).rejects.toMatchObject({
        name: 'AuthTransportError',
        code: 'mismatch',
      });
      expect(mismatched.getAuthTransportError()).toMatch(/expects body refresh/);

      const matched = await loadRuntimeApi({ expect: 'cookie' });
      fetchMock.mockResolvedValueOnce(response(200, COOKIE_CAPABILITY));
      await expect(ensure(matched)).resolves.toBe('cookie');
      expect(matched.getAuthTransportError()).toBeNull();
    });

    it('reports an unreachable, non-OK or malformed capability instead of guessing', async () => {
      const offline = await loadRuntimeApi();
      fetchMock.mockRejectedValueOnce(new Error('network down'));
      await expect(ensure(offline)).rejects.toMatchObject({ code: 'unavailable' });
      expect(offline.getAuthTransportError()).toMatch(/Could not read the API auth capability/);

      const nonOk = await loadRuntimeApi();
      fetchMock.mockResolvedValueOnce(response(503, { success: false }));
      await expect(ensure(nonOk)).rejects.toMatchObject({ code: 'unavailable' });
      expect(nonOk.getAuthTransportError()).toMatch(/HTTP 503/);

      const malformedJson = await loadRuntimeApi();
      fetchMock.mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => {
          throw new Error('not json');
        },
      });
      await expect(ensure(malformedJson)).rejects.toMatchObject({ code: 'invalid-policy' });

      const unknownTransport = await loadRuntimeApi();
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { refreshTransport: 'magic' } })
      );
      await expect(ensure(unknownTransport)).rejects.toMatchObject({
        code: 'invalid-policy',
      });
    });

    it('refuses a cookie capability with weakened attributes', async () => {
      const variants = [
        { ...COOKIE_CAPABILITY.data, cookie: null },
        {
          ...COOKIE_CAPABILITY.data,
          cookie: { ...COOKIE_CAPABILITY.data.cookie, name: '' },
        },
        {
          ...COOKIE_CAPABILITY.data,
          cookie: { ...COOKIE_CAPABILITY.data.cookie, path: 'api/v1/auth' },
        },
        {
          ...COOKIE_CAPABILITY.data,
          cookie: { ...COOKIE_CAPABILITY.data.cookie, sameSite: 'None' },
        },
        {
          ...COOKIE_CAPABILITY.data,
          cookie: { ...COOKIE_CAPABILITY.data.cookie, secure: false },
        },
        {
          ...COOKIE_CAPABILITY.data,
          cookie: { ...COOKIE_CAPABILITY.data.cookie, httpOnly: false },
        },
      ];
      for (const data of variants) {
        const api = await loadRuntimeApi();
        fetchMock.mockResolvedValueOnce(response(200, { success: true, data }));
        await expect(ensure(api)).rejects.toMatchObject({ code: 'invalid-policy' });
        expect(api.getAuthTransportError()).toMatch(/SameSite=Strict/);
      }
    });

    it('refuses cookie mode when credentialed CORS or the web origin is rejected', async () => {
      const noCredentials = await loadRuntimeApi();
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: {
            ...COOKIE_CAPABILITY.data,
            cors: { ...COOKIE_CAPABILITY.data.cors, credentials: false },
          },
        })
      );
      await expect(ensure(noCredentials)).rejects.toMatchObject({ code: 'cors' });
      expect(noCredentials.getAuthTransportError()).toMatch(/credentialed CORS/);

      const originRejected = await loadRuntimeApi();
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: {
            ...COOKIE_CAPABILITY.data,
            cors: { ...COOKIE_CAPABILITY.data.cors, requestOriginAllowed: false },
          },
        })
      );
      await expect(ensure(originRejected)).rejects.toMatchObject({ code: 'cors' });
      expect(originRejected.getAuthTransportError()).toMatch(/does not allow the web origin/);
    });

    it('accepts cookie mode on a same-origin API path even without a CORS allowlist', async () => {
      const api = await loadRuntimeApi({
        apiUrl: `${window.location.origin}/api/v1`,
      });
      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: {
            ...COOKIE_CAPABILITY.data,
            cors: { ...COOKIE_CAPABILITY.data.cors, requestOriginAllowed: false },
          },
        })
      );
      await expect(ensure(api)).resolves.toBe('cookie');
    });

    it('aborts a stalled capability probe instead of hanging the boot', async () => {
      vi.useFakeTimers();
      try {
        const api = await loadRuntimeApi();
        let signal: AbortSignal | undefined;
        fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => {
          signal = init.signal ?? undefined;
          return new Promise((_resolve, reject) => {
            signal!.addEventListener('abort', () => reject(new Error('aborted')));
          });
        });
        const pending = ensure(api);
        // Attach the rejection assertion before advancing: the abort fires while
        // the fake clock moves, and an unobserved promise would be reported as
        // an unhandled rejection even though the test awaits it next.
        const rejected = expect(pending).rejects.toMatchObject({ code: 'unavailable' });
        await vi.advanceTimersByTimeAsync(10_000);
        await rejected;
        expect(signal?.aborted).toBe(true);
        expect(api.getAuthTransportError()).toMatch(/aborted/);
      } finally {
        vi.useRealTimers();
      }
    });

    it('single-flights concurrent capability probes and caches the answer', async () => {
      const api = await loadRuntimeApi();
      let release!: (value: ReturnType<typeof response>) => void;
      fetchMock.mockImplementationOnce(
        () => new Promise((resolve) => (release = resolve as never))
      );
      const first = ensure(api);
      const second = ensure(api);
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      release(response(200, BODY_CAPABILITY));
      await expect(Promise.all([first, second])).resolves.toEqual(['body', 'body']);
      await expect(ensure(api)).resolves.toBe('body');
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('does not install the broadcast channel twice when setup is re-applied', async () => {
      vi.stubGlobal('BroadcastChannel', FakeChannel);
      try {
        FakeChannel.instances = [];
        const api = await loadCookieApi();
        (api as never as { applyTransportSetup: (mode: 'cookie') => void }).applyTransportSetup(
          'cookie'
        );
        expect(FakeChannel.instances).toHaveLength(1);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('shows body-token refresh only after runtime resolution, never from a build flag', async () => {
      const api = await loadRuntimeApi();
      fetchMock
        .mockResolvedValueOnce(response(200, BODY_CAPABILITY))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'fresh', refreshToken: 'r2' } })
        );
      api.setTokens('old', 'r1');
      await expect(
        (api as never as { refreshAccess: () => Promise<boolean> }).refreshAccess()
      ).resolves.toBe(true);
      expect(calls()[1].init.body).toBe(JSON.stringify({ refreshToken: 'r1' }));
      expect(api.getToken()).toBe('fresh');
    });

    it('exposes a transport failure on login and register without logging a credential', async () => {
      const api = await loadRuntimeApi();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toBeNull();
      expect(api.getAuthTransportError()).toMatch(/Could not read/);

      const register = await loadRuntimeApi();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(
        register.register({
          email: 'a@example.test',
          password: 'password123',
          name: 'Sara',
          age: 31,
          acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
        })
      ).resolves.toBeNull();
      expect(register.getAuthTransportError()).toMatch(/Could not read/);
    });
  });

  describe('cookie mode', () => {
    it('removes legacy keys, keeps tokens in memory and never mirrors them to storage', async () => {
      localStorage.setItem('tills_token', 'stale-access');
      localStorage.setItem('tills_refresh', 'stale-refresh');
      const api = await loadCookieApi();
      expect(api.getToken()).toBeNull();
      expect(localStorage.getItem('tills_token')).toBeNull();
      expect(localStorage.getItem('tills_refresh')).toBeNull();

      const listener = vi.fn();
      api.onTokenChange(listener);
      api.setTokens('access', 'ignored-refresh');
      expect(api.getToken()).toBe('access');
      expect(listener).toHaveBeenLastCalledWith('access', 'session');
      expect(localStorage.getItem('tills_token')).toBeNull();
      expect(localStorage.getItem('tills_refresh')).toBeNull();

      api.setTokens(null, null);
      expect(api.getToken()).toBeNull();
    });

    it('restores a session from the cookie, then probes the member', async () => {
      const api = await loadCookieApi();
      fetchMock
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'cookie-access' } })
        )
        .mockResolvedValueOnce(response(200, { success: true, data: userRow }));

      await expect(api.initAuth()).resolves.toMatchObject({
        token: 'cookie-access',
        user: { id: 'u1' },
      });
      const [refresh, me] = calls();
      expect(refresh.url).toBe('https://api.tillsamanas.test/api/v1/auth/refresh');
      expect(refresh.init).toMatchObject({
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'fetch' },
      });
      expect(refresh.init.body).toBeUndefined();
      expect(me.init.headers.Authorization).toBe('Bearer cookie-access');
      expect(localStorage.getItem('tills_token')).toBeNull();
      expect(localStorage.getItem('tills_refresh')).toBeNull();
    });

    it('treats a rejected or unreachable cookie refresh as signed out', async () => {
      const rejected = await loadCookieApi();
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(rejected.initAuth()).resolves.toBeNull();
      expect(rejected.getToken()).toBeNull();

      const offline = await loadCookieApi();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(offline.initAuth()).resolves.toBeNull();
      expect(offline.getToken()).toBeNull();
    });

    it('refreshes once on a 401 even without a readable refresh token', async () => {
      const api = await loadCookieApi();
      api.setTokens('old', null);
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'renewed' } })
        )
        .mockResolvedValueOnce(response(200, { success: true, data: [] }));

      await api.getEvents();
      expect(calls().map((call) => call.url)).toEqual([
        'https://api.tillsamanas.test/api/v1/events?limit=100',
        'https://api.tillsamanas.test/api/v1/auth/refresh',
        'https://api.tillsamanas.test/api/v1/events?limit=100',
      ]);
      expect(api.getToken()).toBe('renewed');
      expect(localStorage.getItem('tills_refresh')).toBeNull();
    });

    it('sends credentialed auth calls and clears memory on logout', async () => {
      const api = await loadCookieApi();
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'login-token', user: userRow } })
      );
      await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toMatchObject({
        token: 'login-token',
      });
      expect(calls()[0].init).toMatchObject({ credentials: 'include' });

      fetchMock.mockResolvedValueOnce(
        response(201, { success: true, data: { token: 'register-token', user: userRow } })
      );
      await expect(
        api.register({
          email: 'a@example.test',
          password: 'password123',
          name: 'Sara',
          age: 31,
          acceptGuidelines: true,
        guidelinesVersion: '2026-12-01',
        })
      ).resolves.toMatchObject({ token: 'register-token' });
      expect(calls()[1].init).toMatchObject({ credentials: 'include' });

      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.logout()).resolves.toBe(true);
      expect(api.getToken()).toBeNull();
      expect(calls()[2].init).toMatchObject({
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'fetch' },
      });
      expect(calls()[2].init.body).toBeUndefined();

      // A direct request with no memory token must still reach the network so
      // the HttpOnly cookie can authenticate it; only legacy mode short-circuits.
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await (api as never as { request: (path: string) => Promise<Response> }).request('/private');
      expect(calls()[3].init.headers.Authorization).toBeUndefined();
    });

    it('keeps the session when the server cannot clear the cookie', async () => {
      const api = await loadCookieApi();
      api.setTokens('access', null);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.logout()).resolves.toBe(false);
      expect(api.getToken()).toBe('access');

      fetchMock.mockResolvedValueOnce(response(403, { success: false }));
      await expect(api.logout()).resolves.toBe(false);
      expect(api.getToken()).toBe('access');

      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.logout()).resolves.toBe(true);
      expect(api.getToken()).toBeNull();
      expect(localStorage.getItem('tills_refresh')).toBeNull();
    });

    it('lets account deletion and reset responses clear the cookie', async () => {
      const api = await loadCookieApi();
      api.setTokens('access', null);
      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.deleteAccount('password123')).resolves.toEqual({ success: true });
      expect(calls()[0].init).toMatchObject({ method: 'DELETE', credentials: 'include' });
      expect(api.getToken()).toBeNull();

      fetchMock.mockResolvedValueOnce(response(200, { success: true }));
      await expect(api.resetPassword('x'.repeat(20), 'new-password')).resolves.toMatchObject({
        success: true,
      });
      expect(calls()[1].init).toMatchObject({ credentials: 'include' });

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { changed: true } })
      );
      await expect(api.confirmEmailChange('x'.repeat(20))).resolves.toBe('changed');
      expect(calls()[2].init).toMatchObject({ credentials: 'include' });
    });

    it('adopts a matching sibling token and clears on its sign-out', async () => {
      vi.stubGlobal('BroadcastChannel', FakeChannel);
      try {
        FakeChannel.instances = [];
        const api = await loadCookieApi();
        const channel = FakeChannel.instances[0]!;
        const ended = vi.fn();
        api.onSessionEnded(ended);
        expect(channel.name).toBe('tills:auth');

        // A guest tab has no session to refresh; it must ignore sibling tokens.
        channel.emit({ type: 'token', token: 'sibling-access' });
        expect(api.getToken()).toBeNull();
        expect(ended).not.toHaveBeenCalled();

        api.setTokens('my-access', null, 'session', 'u1');
        channel.emit({ type: 'token', token: 'sibling-access', memberId: 'u1' });
        expect(api.getToken()).toBe('sibling-access');

        // Malformed or unrelated messages must not replace or clear a token.
        channel.emit({ type: 'token' });
        channel.emit({ type: 'other', token: 'ignored' });
        channel.emit(null);
        expect(api.getToken()).toBe('sibling-access');
        expect(ended).not.toHaveBeenCalled();

        channel.emit({ type: 'signout', memberId: 'u1' });
        expect(api.getToken()).toBeNull();
        expect(ended).toHaveBeenCalledTimes(1);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('announces account deletion to sibling tabs', async () => {
      vi.stubGlobal('BroadcastChannel', FakeChannel);
      try {
        FakeChannel.instances = [];
        const api = await loadCookieApi();
        const channel = FakeChannel.instances[0]!;
        api.setTokens('access', null);

        fetchMock.mockResolvedValueOnce(response(200, { success: true }));
        await expect(api.deleteAccount('password123')).resolves.toEqual({ success: true });
        expect(channel.messages).toContainEqual({ type: 'signout' });
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('publishes a refreshed token and a sign-out to sibling tabs', async () => {
      vi.stubGlobal('BroadcastChannel', FakeChannel);
      try {
        FakeChannel.instances = [];
        const api = await loadCookieApi();
        const channel = FakeChannel.instances[0]!;
        api.setTokens('stale', null);

        fetchMock
          .mockResolvedValueOnce(response(401, { success: false }))
          .mockResolvedValueOnce(
            response(200, { success: true, data: { token: 'fresh' } })
          )
          .mockResolvedValueOnce(response(200, { success: true, data: [] }));
        await api.getEvents();
        expect(channel.messages).toContainEqual({ type: 'token', token: 'fresh' });

        fetchMock.mockResolvedValueOnce(response(200, { success: true }));
        await expect(api.logout()).resolves.toBe(true);
        expect(channel.messages).toContainEqual({ type: 'signout' });
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('serialises through the Web Lock and accepts a token published during the wait', async () => {
      const api = await loadCookieApi();
      api.setTokens('stale', null);
      const request = vi.fn(
        async (_name: string, callback: () => Promise<boolean>) => {
          api.setTokens('from-sibling', null, 'refresh');
          return callback();
        }
      );
      vi.stubGlobal('navigator', { locks: { request } });
      try {
        await expect(
          (api as never as { refreshAccess: () => Promise<boolean> }).refreshAccess()
        ).resolves.toBe(true);
        expect(request).toHaveBeenCalledWith('tills:auth-refresh', expect.any(Function));
        expect(api.getToken()).toBe('from-sibling');
        expect(fetchMock).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('abandons a stalled refresh so the shared lock is released', async () => {
      vi.useFakeTimers();
      try {
        const api = await loadCookieApi();
        let signal: AbortSignal | undefined;
        fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => {
          signal = init.signal ?? undefined;
          return new Promise((_resolve, reject) => {
            signal!.addEventListener('abort', () => reject(new Error('aborted')));
          });
        });

        const pending = api.initAuth();
        await vi.advanceTimersByTimeAsync(10_000);
        await expect(pending).resolves.toBeNull();
        expect(signal?.aborted).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('performs one refresh inside the lock when no sibling published a token', async () => {
      const api = await loadCookieApi();
      api.setTokens('stale', null);
      const request = vi.fn(async (_name: string, callback: () => Promise<boolean>) =>
        callback()
      );
      vi.stubGlobal('navigator', { locks: { request } });
      try {
        fetchMock.mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'inside-lock' } })
        );
        await expect(
          (api as never as { refreshAccess: () => Promise<boolean> }).refreshAccess()
        ).resolves.toBe(true);
        expect(request).toHaveBeenCalledTimes(1);
        expect(api.getToken()).toBe('inside-lock');
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('falls back without navigator and without a window', async () => {
      vi.stubGlobal('navigator', undefined);
      try {
        const api = await loadCookieApi();
        fetchMock.mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'no-locks' } })
        );
        await expect(
          (api as never as { refreshAccess: () => Promise<boolean> }).refreshAccess()
        ).resolves.toBe(true);
        expect(api.getToken()).toBe('no-locks');
      } finally {
        vi.unstubAllGlobals();
      }

      vi.stubGlobal('window', undefined);
      try {
        const api = await loadCookieApi();
        expect(api.getToken()).toBeNull();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
});
