import { beforeEach, describe, expect, it, vi } from 'vitest';

type FetchCall = { url: string; init: any };

const fetchMock = vi.fn();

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
): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    blob: async () => new Blob(['payload']),
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
  } as unknown as Response;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function loadApi() {
  vi.resetModules();
  delete process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT;
  const mod = await import('../../lib/api');
  return new mod.ApiService(false);
}

async function loadCookieApi() {
  vi.resetModules();
  delete process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT;
  const mod = await import('../../lib/api');
  return new mod.ApiService(true);
}

const userRow = { id: 'u1', name: 'Sara', isVerified: true, age: 31 };
const userRow2 = { id: 'u2', name: 'Ali', isVerified: true, age: 32 };

const registerParams = {
  email: 'a@example.test',
  password: 'password123',
  name: 'Sara',
  age: 31,
  acceptGuidelines: true as const,
  guidelinesVersion: '2026-12-01',
};

function calls(): FetchCall[] {
  return fetchMock.mock.calls.map(([url, init]) => ({ url: String(url), init }));
}

describe('api session hardening', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
  });

  it('detaches connection and rate-limit listeners through their unsubscribe functions', async () => {
    const api = await loadApi();
    const connection = vi.fn();
    const rate = vi.fn();
    const offConnection = api.onConnectionChange(connection);
    const offRate = api.onRateLimit(rate);
    expect(connection).toHaveBeenCalledTimes(1);
    expect(rate).toHaveBeenCalledTimes(1);

    offConnection();
    offRate();
    window.dispatchEvent(new Event('offline'));
    expect(connection).toHaveBeenCalledTimes(1);
    expect(rate).toHaveBeenCalledTimes(1);
  });

  describe('session generation guards', () => {
    it('does not refresh or retry a 401 after another account signs in', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const gate = deferred<Response>();
      fetchMock.mockReturnValueOnce(gate.promise);

      const pending = api.request('/probe');
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      gate.resolve(response(401, { success: false }));

      const res = await pending;
      expect(res.status).toBe(401);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(api.getToken()).toBe('B-token');
      expect(localStorage.getItem('tills_refresh')).toBe('B-refresh');
    });

    it('does not retry when the generation changes while a refresh reports success', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      (api as unknown as { refreshAccess: () => Promise<boolean> }).refreshAccess = async () => {
        api.setTokens('B-token', 'B-refresh', 'session', 'uB');
        return true;
      };

      const res = await api.request('/probe');
      expect(res.status).toBe(401);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(api.getToken()).toBe('B-token');
    });

    it('discards a late refresh response after sign-out and aborts its controller', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1', 'session', 'u1');
      const gate = deferred<Response>();
      let refreshSignal: AbortSignal | undefined;
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockImplementationOnce((_url: string, init: RequestInit) => {
          refreshSignal = init.signal ?? undefined;
          return gate.promise;
        });

      const pending = api.request('/probe');
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      api.clearSession();
      expect(refreshSignal?.aborted).toBe(true);
      gate.resolve(
        response(200, {
          success: true,
          data: { token: 'late-token', refreshToken: 'late-refresh' },
        })
      );

      const res = await pending;
      expect(res.status).toBe(401);
      expect(api.getToken()).toBeNull();
      expect(localStorage.getItem('tills_token')).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('does not mark a late aborted refresh as temporary after sign-out', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1', 'session', 'u1');
      const gate = deferred<Response>();
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockImplementationOnce((_url: string, init: RequestInit) => {
          init.signal?.addEventListener('abort', () => gate.reject(new Error('aborted')));
          return gate.promise;
        });

      const pending = api.request('/probe');
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      api.clearSession();
      const res = await pending;
      expect(res.status).toBe(401);
      expect(api.getToken()).toBeNull();
      expect(api.isRefreshTemporarilyUnavailable()).toBe(false);
    });

    it('discards a refresh body that arrives after sign-out', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1', 'session', 'u1');
      const gate = deferred<void>();
      const slowJson = response(200, {
        success: true,
        data: { token: 'late-body', refreshToken: 'late-body-r' },
      });
      slowJson.json = async () => {
        await gate.promise;
        return { success: true, data: { token: 'late-body', refreshToken: 'late-body-r' } };
      };
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(slowJson);

      const pending = api.request('/probe');
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      api.clearSession();
      gate.resolve();

      const res = await pending;
      expect(res.status).toBe(401);
      expect(api.getToken()).toBeNull();
      expect(localStorage.getItem('tills_token')).toBeNull();
    });

    it('discards a late refresh rejection after a new sign-in without clearing it', async () => {
      const api = await loadApi();
      const ended = vi.fn();
      api.onSessionEnded(ended);
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const gate = deferred<Response>();
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockReturnValueOnce(gate.promise);

      const pending = api.request('/probe');
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      gate.resolve(response(401, { success: false }));

      const res = await pending;
      expect(res.status).toBe(401);
      expect(api.getToken()).toBe('B-token');
      expect(localStorage.getItem('tills_refresh')).toBe('B-refresh');
      expect(ended).not.toHaveBeenCalled();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('skips a refresh waiting on the Web Lock when the session ended', async () => {
      const api = await loadCookieApi();
      api.setTokens('stale', null, 'session', 'u1');
      let release!: () => void;
      let run: (() => Promise<boolean>) | undefined;
      vi.stubGlobal('navigator', {
        locks: {
          request: vi.fn((_name: string, callback: () => Promise<boolean>) => {
            run = callback;
            return new Promise<boolean>((resolve) => {
              release = () => resolve(callback());
            });
          }),
        },
      });
      try {
        const pending = (
          api as unknown as { refreshAccess: () => Promise<boolean> }
        ).refreshAccess();
        await vi.waitFor(() => expect(run).toBeDefined());
        api.setTokens('other', null, 'session', 'u2');
        release();
        await expect(pending).resolves.toBe(false);
        expect(fetchMock).not.toHaveBeenCalled();
        expect(api.getToken()).toBe('other');
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('clears sibling tabs when a refresh is rejected', async () => {
      vi.stubGlobal('BroadcastChannel', FakeChannel);
      try {
        FakeChannel.instances = [];
        const api = await loadCookieApi();
        const channel = FakeChannel.instances[0]!;
        const ended = vi.fn();
        api.onSessionEnded(ended);
        api.setTokens('old', null, 'session', 'u1');
        fetchMock
          .mockResolvedValueOnce(response(401, { success: false }))
          .mockResolvedValueOnce(response(401, { success: false }));

        const res = await api.request('/probe');
        expect(res.status).toBe(401);
        expect(channel.messages).toContainEqual({ type: 'signout', memberId: 'u1' });
        expect(ended).toHaveBeenCalledTimes(1);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('does not refresh or retry acceptGuidelines after an account switch', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const gate = deferred<Response>();
      fetchMock.mockReturnValueOnce(gate.promise);

      const pending = api.acceptGuidelines('2026-12-01');
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      gate.resolve(response(401, { success: false }));

      await expect(pending).resolves.toEqual({ success: false, code: 'unavailable' });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(api.getToken()).toBe('B-token');
    });

    it('does not retry acceptGuidelines when a refresh loses the session', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const gate = deferred<Response>();
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockReturnValueOnce(gate.promise);

      const pending = api.acceptGuidelines('2026-12-01');
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      gate.resolve(response(401, { success: false }));

      await expect(pending).resolves.toEqual({ success: false, code: 'unavailable' });
      expect(api.getToken()).toBe('B-token');
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('does not retry acceptGuidelines when a processed refresh reports success after a switch', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      (api as unknown as { refreshAccess: () => Promise<boolean> }).refreshAccess = async () => {
        api.setTokens('B-token', 'B-refresh', 'session', 'uB');
        return true;
      };

      await expect(api.acceptGuidelines('2026-12-01')).resolves.toEqual({
        success: false,
        code: 'unavailable',
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(api.getToken()).toBe('B-token');
    });

    it('ignores a retried acceptGuidelines response after an account switch', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const retryGate = deferred<Response>();
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'A-fresh', refreshToken: 'A-r2' } })
        )
        .mockReturnValueOnce(retryGate.promise);

      const pending = api.acceptGuidelines('2026-12-01');
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      retryGate.resolve(
        response(200, { success: true, data: { ...userRow, guidelinesVersion: '2026-12-01' } })
      );

      await expect(pending).resolves.toEqual({ success: false, code: 'unavailable' });
      expect(api.getToken()).toBe('B-token');
    });

    it('does not clear or retry logoutAll after an account switch', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const gate = deferred<Response>();
      fetchMock.mockReturnValueOnce(gate.promise);

      const pending = api.logoutAll();
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      gate.resolve(response(401, { success: false }));

      await expect(pending).resolves.toBe('failed');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(api.getToken()).toBe('B-token');
    });

    it('does not retry logoutAll when a refresh loses the session', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const gate = deferred<Response>();
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockReturnValueOnce(gate.promise);

      const pending = api.logoutAll();
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      gate.resolve(response(401, { success: false }));

      await expect(pending).resolves.toBe('failed');
      expect(api.getToken()).toBe('B-token');
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('does not retry logoutAll when a refresh reports success after a switch', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      (api as unknown as { refreshAccess: () => Promise<boolean> }).refreshAccess = async () => {
        api.setTokens('B-token', 'B-refresh', 'session', 'uB');
        return true;
      };

      await expect(api.logoutAll()).resolves.toBe('failed');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(api.getToken()).toBe('B-token');
    });

    it('ignores a retried logoutAll response after an account switch', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const retryGate = deferred<Response>();
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'A-fresh', refreshToken: 'A-r2' } })
        )
        .mockReturnValueOnce(retryGate.promise);

      const pending = api.logoutAll();
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      retryGate.resolve(response(200, { success: true }));

      await expect(pending).resolves.toBe('failed');
      expect(api.getToken()).toBe('B-token');
      expect(localStorage.getItem('tills_refresh')).toBe('B-refresh');
    });

    it('expires logoutAll when no refresh credential exists', async () => {
      const api = await loadApi();
      api.setTokens('t', null, 'session', 'u1');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.logoutAll()).resolves.toBe('expired');
      expect(api.getToken()).toBeNull();
    });

    it('does not clear a newer session from a late cookie-mode logout response', async () => {
      const api = await loadCookieApi();
      api.setTokens('A-token', null, 'session', 'uA');
      const gate = deferred<Response>();
      fetchMock.mockReturnValueOnce(gate.promise);

      const pending = api.logout();
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      api.setTokens('B-token', null, 'session', 'uB');
      gate.resolve(response(200, { success: true }));

      await expect(pending).resolves.toBe(true);
      expect(api.getToken()).toBe('B-token');
    });

    it('does not clear a newer session from a late body-mode logout response', async () => {
      const api = await loadApi();
      api.setTokens('A-token', 'A-refresh', 'session', 'uA');
      const gate = deferred<Response>();
      fetchMock.mockReturnValueOnce(gate.promise);

      const pending = api.logout();
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      api.setTokens('B-token', 'B-refresh', 'session', 'uB');
      gate.resolve(response(200, { success: true }));

      await expect(pending).resolves.toBe(true);
      expect(api.getToken()).toBe('B-token');
      expect(localStorage.getItem('tills_token')).toBe('B-token');
    });
  });

  describe('cross-tab cookie identity', () => {
    it('broadcasts a cookie sign-in and resets active sibling tabs on session or token mismatch', async () => {
      vi.stubGlobal('BroadcastChannel', FakeChannel);
      try {
        FakeChannel.instances = [];
        const api = await loadCookieApi();
        const channel = FakeChannel.instances[0]!;
        const ended = vi.fn();
        api.onSessionEnded(ended);
        const switched = vi.fn();
        api.onSessionSwitch(switched);
        fetchMock.mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'login-token', user: userRow } })
        );
        await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toMatchObject({
          token: 'login-token',
        });
        expect(channel.messages).toContainEqual({
          type: 'session',
          token: 'login-token',
          memberId: 'u1',
        });

        channel.emit({ type: 'session', token: 'other', memberId: 'u2' });
        expect(api.getToken()).toBeNull();
        expect(ended).toHaveBeenCalledTimes(1);
        expect(switched).toHaveBeenCalledTimes(1);

        // A guest has no session to replace and ignores the broadcast.
        channel.emit({ type: 'session', token: 'other' });
        expect(ended).toHaveBeenCalledTimes(1);
        expect(switched).toHaveBeenCalledTimes(1);

        api.setTokens('mine', null, 'session', 'u1');
        channel.emit({ type: 'token', token: 'stranger', memberId: 'u2' });
        expect(api.getToken()).toBeNull();
        expect(ended).toHaveBeenCalledTimes(2);

        api.setTokens('mine', null, 'session', 'u1');
        channel.emit({ type: 'token', token: 'legacy-refresh' });
        expect(api.getToken()).toBe('legacy-refresh');

        channel.emit({ type: 'signout', memberId: 'u2' });
        expect(api.getToken()).toBe('legacy-refresh');
        expect(ended).toHaveBeenCalledTimes(2);

        channel.emit({ type: 'signout' });
        expect(api.getToken()).toBeNull();
        expect(ended).toHaveBeenCalledTimes(3);

        // Without a shell listener the reset still happens and no switch fires.
        api.onSessionSwitch(null);
        api.setTokens('mine', null, 'session', 'u1');
        channel.emit({ type: 'session', token: 'other', memberId: 'u2' });
        expect(api.getToken()).toBeNull();
        expect(ended).toHaveBeenCalledTimes(4);
        expect(switched).toHaveBeenCalledTimes(1);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('resets the tab when a cookie refresh returns another member', async () => {
      vi.stubGlobal('BroadcastChannel', FakeChannel);
      try {
        FakeChannel.instances = [];
        const api = await loadCookieApi();
        const channel = FakeChannel.instances[0]!;
        const ended = vi.fn();
        api.onSessionEnded(ended);
        api.setTokens('u1-token', null, 'session', 'u1');
        fetchMock
          .mockResolvedValueOnce(response(401, { success: false }))
          .mockResolvedValueOnce(
            response(200, {
              success: true,
              data: { token: 'u2-token', user: userRow2 },
            })
          );

        const res = await api.request('/probe');
        expect(res.status).toBe(401);
        expect(api.getToken()).toBeNull();
        expect(ended).toHaveBeenCalledTimes(1);
        expect(channel.messages).not.toContainEqual(
          expect.objectContaining({ type: 'token', token: 'u2-token' })
        );
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('keeps a refresh for the same member and broadcasts its member id', async () => {
      vi.stubGlobal('BroadcastChannel', FakeChannel);
      try {
        FakeChannel.instances = [];
        const api = await loadCookieApi();
        const channel = FakeChannel.instances[0]!;
        api.setTokens('u1-token', null, 'session', 'u1');
        fetchMock
          .mockResolvedValueOnce(response(401, { success: false }))
          .mockResolvedValueOnce(
            response(200, {
              success: true,
              data: { token: 'u1-new', user: userRow },
            })
          )
          .mockResolvedValueOnce(response(200, { success: true, data: [] }));

        await api.request('/events');
        expect(api.getToken()).toBe('u1-new');
        expect(channel.messages).toContainEqual({
          type: 'token',
          token: 'u1-new',
          memberId: 'u1',
        });
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('adopts the member id from a refresh when the tab did not know it', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'fresh', user: userRow } })
        )
        .mockResolvedValueOnce(response(200, { success: true, data: [] }));

      await api.request('/events');
      expect(api.getToken()).toBe('fresh');
    });
  });

  describe('body-token storage ownership', () => {
    it('keeps the current account keys when a stale tab signs out', async () => {
      const stale = await loadApi();
      stale.setTokens('token-A', 'refresh-A', 'session', 'uA');
      const current = await loadApi();
      current.setTokens('token-B', 'refresh-B', 'session', 'uB');

      stale.clearSession();
      expect(stale.getToken()).toBeNull();
      expect(localStorage.getItem('tills_token')).toBe('token-B');
      expect(localStorage.getItem('tills_refresh')).toBe('refresh-B');
      expect(current.getToken()).toBe('token-B');
    });

    it('keeps the current account keys when a stale tab refresh is rejected', async () => {
      const stale = await loadApi();
      stale.setTokens('token-A', 'refresh-A', 'session', 'uA');
      const current = await loadApi();
      current.setTokens('token-B', 'refresh-B', 'session', 'uB');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(401, { success: false }));

      const res = await stale.request('/probe');
      expect(res.status).toBe(401);
      expect(stale.getToken()).toBeNull();
      expect(localStorage.getItem('tills_token')).toBe('token-B');
      expect(localStorage.getItem('tills_refresh')).toBe('refresh-B');
      expect(current.getToken()).toBe('token-B');
    });

    it('does not let a stale refresh overwrite the current account tokens', async () => {
      const stale = await loadApi();
      stale.setTokens('token-A', 'refresh-A', 'session', 'uA');
      const current = await loadApi();
      current.setTokens('token-B', 'refresh-B', 'session', 'uB');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(
          response(200, { success: true, data: { token: 'token-A2', refreshToken: 'refresh-A2' } })
        )
        .mockResolvedValueOnce(response(200, { success: true, data: [] }));

      await stale.request('/events');
      expect(stale.getToken()).toBe('token-A2');
      expect(localStorage.getItem('tills_token')).toBe('token-B');
      expect(localStorage.getItem('tills_refresh')).toBe('refresh-B');
    });

    it('a guest clear or refresh never touches another tab stored tokens', async () => {
      const guest = await loadApi();
      localStorage.setItem('tills_token', 'other-token');
      localStorage.setItem('tills_refresh', 'other-refresh');
      localStorage.setItem('tills_session', 'other-owner');

      guest.setTokens('orphan', null, 'refresh');
      expect(guest.getToken()).toBe('orphan');
      expect(localStorage.getItem('tills_token')).toBe('other-token');

      guest.clearSession();
      expect(guest.getToken()).toBeNull();
      expect(localStorage.getItem('tills_token')).toBe('other-token');
      expect(localStorage.getItem('tills_refresh')).toBe('other-refresh');
    });

    it('ignores removal of another account token and resets only on its own', async () => {
      const api = await loadApi();
      api.setTokens('my-token', 'my-refresh', 'session', 'u1');
      const ended = vi.fn();
      api.onSessionEnded(ended);

      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'tills_token',
          newValue: null,
          oldValue: 'other-token',
        })
      );
      expect(api.getToken()).toBe('my-token');
      expect(ended).not.toHaveBeenCalled();

      localStorage.removeItem('tills_token');
      localStorage.removeItem('tills_refresh');
      localStorage.removeItem('tills_session');
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'tills_token',
          newValue: null,
          oldValue: 'my-token',
        })
      );
      expect(api.getToken()).toBeNull();
      expect(ended).toHaveBeenCalledTimes(1);

      // A second removal event after the tab has already reset is ignored.
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'tills_token', newValue: null })
      );
      expect(ended).toHaveBeenCalledTimes(1);
    });
  });

  describe('cancelled sign-in attempts', () => {
    it('does not store tokens or a challenge from a cancelled register or login', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(
        response(201, {
          success: true,
          data: { token: 'reg-token', refreshToken: 'reg-refresh', user: userRow },
        })
      );
      await expect(
        api.register(registerParams, { isCurrent: () => false })
      ).resolves.toBeNull();
      expect(api.getToken()).toBeNull();
      expect(api.getAuthError()).toMatchObject({ code: 'cancelled' });

      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'login-token', user: userRow } })
      );
      await expect(
        api.login({ email: 'a@example.test', password: 'x' }, { isCurrent: () => false })
      ).resolves.toBeNull();
      expect(api.getToken()).toBeNull();

      fetchMock.mockResolvedValueOnce(
        response(200, {
          success: true,
          data: {
            mfaRequired: true,
            challengeId: 'c1',
            expiresAt: '2026-12-13T12:05:00.000Z',
            methods: ['totp'],
          },
        })
      );
      await expect(
        api.login({ email: 'a@example.test', password: 'x' }, { isCurrent: () => false })
      ).resolves.toBeNull();
    });

    it('accepts options that do not cancel and passes the signal to fetch', async () => {
      const api = await loadApi();
      const controller = new AbortController();
      fetchMock.mockResolvedValueOnce(
        response(200, { success: true, data: { token: 'login-token', user: userRow } })
      );
      await expect(
        api.login(
          { email: 'a@example.test', password: 'x' },
          { signal: controller.signal, isCurrent: () => true }
        )
      ).resolves.toMatchObject({ token: 'login-token' });
      expect(calls()[0].init.signal).toBe(controller.signal);

      fetchMock.mockResolvedValueOnce(
        response(201, {
          success: true,
          data: { token: 'reg-token', user: userRow },
        })
      );
      await expect(api.register(registerParams, {})).resolves.toMatchObject({
        token: 'reg-token',
      });
    });

    it('classifies an aborted register or login fetch as cancelled', async () => {
      const api = await loadApi();
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const aborted = new AbortController();
      aborted.abort();
      fetchMock.mockRejectedValueOnce(new Error('aborted'));
      await expect(
        api.register(registerParams, { signal: aborted.signal, isCurrent: () => false })
      ).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({ code: 'cancelled' });

      const controller = new AbortController();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(
        api.login(
          { email: 'a@example.test', password: 'x' },
          { signal: controller.signal, isCurrent: () => false }
        )
      ).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({ code: 'cancelled' });
      expect(log).not.toHaveBeenCalled();
      log.mockRestore();
    });

    it('sends the guidelines version with registration and exposes the outdated code', async () => {
      const api = await loadApi();
      fetchMock.mockResolvedValueOnce(
        response(409, {
          success: false,
          code: 'GUIDELINES_OUTDATED',
          message: 'Read the current version',
          currentVersion: '2026-12-01',
        })
      );
      await expect(api.register(registerParams)).resolves.toBeNull();
      expect(api.getAuthError()).toMatchObject({ status: 409, code: 'GUIDELINES_OUTDATED' });
      expect(calls()[0].init.body).toContain('"guidelinesVersion":"2026-12-01"');
    });
  });

  describe('session revalidation', () => {
    it('returns true when the live probe answers OK or a transient failure', async () => {
      const api = await loadApi();
      api.setTokens('t', 'r', 'session', 'u1');
      fetchMock.mockResolvedValueOnce(response(200, { success: true, data: userRow }));
      await expect(api.revalidateSession()).resolves.toBe(true);

      fetchMock.mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.revalidateSession()).resolves.toBe(true);
      expect(api.getToken()).toBe('t');

      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.revalidateSession()).resolves.toBe(true);
      expect(api.getToken()).toBe('t');
    });

    it('refreshes once and retries the probe when the access token is rejected', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1', 'session', 'u1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(200, { success: true, data: { token: 'fresh' } }))
        .mockResolvedValueOnce(response(200, { success: true, data: userRow }));
      await expect(api.revalidateSession()).resolves.toBe(true);
      expect(api.getToken()).toBe('fresh');
    });

    it('keeps the session on a temporary refresh failure during revalidation', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1', 'session', 'u1');
      fetchMock
        .mockResolvedValueOnce(response(403, { success: false }))
        .mockResolvedValueOnce(response(503, { success: false }));
      await expect(api.revalidateSession()).resolves.toBe(true);
      expect(api.getToken()).toBe('old');
    });

    it('returns false when the refresh is rejected and clears the session once', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1', 'session', 'u1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.revalidateSession()).resolves.toBe(false);
      expect(api.getToken()).toBeNull();
    });

    it('clears an unrefreshable access token when the probe is rejected', async () => {
      const api = await loadApi();
      api.setTokens('only-access', null, 'session', 'u1');
      fetchMock.mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.revalidateSession()).resolves.toBe(false);
      expect(api.getToken()).toBeNull();
    });

    it('clears the session when the post-refresh probe is still rejected', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1', 'session', 'u1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(200, { success: true, data: { token: 'fresh' } }))
        .mockResolvedValueOnce(response(401, { success: false }));
      await expect(api.revalidateSession()).resolves.toBe(false);
      expect(api.getToken()).toBeNull();
    });

    it('keeps the session when the post-refresh probe has a transient failure', async () => {
      const api = await loadApi();
      api.setTokens('old', 'refresh-1', 'session', 'u1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(200, { success: true, data: { token: 'fresh' } }))
        .mockResolvedValueOnce(response(500, { success: false }));
      await expect(api.revalidateSession()).resolves.toBe(true);
      expect(api.getToken()).toBe('fresh');

      api.setTokens('old-2', 'refresh-2', 'session', 'u1');
      fetchMock
        .mockResolvedValueOnce(response(401, { success: false }))
        .mockResolvedValueOnce(response(200, { success: true, data: { token: 'fresh-2' } }))
        .mockRejectedValueOnce(new Error('offline'));
      await expect(api.revalidateSession()).resolves.toBe(true);
      expect(api.getToken()).toBe('fresh-2');
    });

    it('keeps a cookie session when revalidation hits a transient probe error', async () => {
      const api = await loadCookieApi();
      api.setTokens('cookie-access', null, 'session', 'u1');
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await expect(api.revalidateSession()).resolves.toBe(true);
      expect(api.getToken()).toBe('cookie-access');
    });
  });
});
